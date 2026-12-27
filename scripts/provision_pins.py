#!/usr/bin/env python3
"""Per-daemon independent PIN provisioning helper for the PS5 MCP Suite (Decision 6B).

Security invariants:
- Generates cryptographically random independent 6-digit PINs per daemon (`secrets`).
- Preserves existing valid `pin.txt` files by default (requires `--rotate` to replace).
- Fails safely on malformed/unreadable existing `pin.txt` files without silent overwrite.
- Dry-run simulation is supported (`--dry-run`, enabled by default unless `--apply` is given).
- NEVER prints, logs, or accepts PIN secrets in stdout, stderr, reports, or CLI args.
- Restricts file permissions to 0600 (local POSIX) / `SITE CHMOD 600` (FTP, best-effort).
- Leaves `ps5-fs-mcp`'s `pin.txt` read/write block intact.
"""

from __future__ import annotations

import argparse
import ftplib
import io
import json
import os
import secrets
import stat
import sys
from dataclasses import dataclass
from pathlib import Path

DAEMON_PIN_PATHS: dict[str, str] = {
    "ps5launcher": "/data/ps5launcher/pin.txt",
    "ps5-screen-mcp": "/data/ps5-screen-mcp/pin.txt",
    "ps5-input-mcp": "/data/ps5-input-mcp/pin.txt",
    "ps5-perf-mcp": "/data/ps5-perf-mcp/pin.txt",
    "ps5-log-mcp": "/data/ps5-log-mcp/pin.txt",
    "ps5-fs-mcp": "/data/ps5-fs-mcp/pin.txt",
    "ps5-debug-mcp": "/data/ps5-debug-mcp/pin.txt",
    "ps5-sysprobe-mcp": "/data/ps5-sysprobe-mcp/pin.txt",
    "ps5-title-mcp": "/data/ps5-title-mcp/pin.txt",
    "ps5-save-mcp": "/data/ps5-save-mcp/pin.txt",
    "ps5-audio-mcp": "/data/ps5-audio-mcp/pin.txt",
    "ps5-net-mcp": "/data/ps5-net-mcp/pin.txt",
}


def is_valid_pin_bytes(raw: bytes) -> bool:
    stripped = raw.rstrip(b"\r\n")
    return len(stripped) == 6 and all(48 <= b <= 57 for b in stripped)


def generate_random_pin_bytes() -> bytes:
    digits = "".join(secrets.choice("0123456789") for _ in range(6))
    return (digits + "\n").encode("ascii")


@dataclass(frozen=True)
class ProvisionEntry:
    daemon: str
    path: str
    action: str  # KEEP_EXISTING | CREATE_NEW | ROTATE | ERROR_INVALID_EXISTING | ERROR_IO
    applied: bool
    detail: str

    def to_dict(self) -> dict[str, object]:
        return {
            "daemon": self.daemon,
            "path": self.path,
            "action": self.action,
            "applied": self.applied,
            "detail": self.detail,
        }


def _check_posix_perms_safe(path: Path) -> str | None:
    if os.name == "nt":
        return None
    mode = stat.S_IMODE(path.stat().st_mode)
    if mode & 0o077:
        return f"insecure_permissions_0{mode:03o}"
    return None


def _write_secret_file_atomic(target: Path, data: bytes) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    if os.name != "nt":
        try:
            os.chmod(target.parent, 0o700)
        except OSError:
            pass
    tmp = target.with_name(target.name + ".tmp")
    flags = os.O_WRONLY | os.O_CREAT | os.O_TRUNC
    fd = os.open(str(tmp), flags, 0o600)
    try:
        os.write(fd, data)
        os.fsync(fd)
    finally:
        os.close(fd)
    if os.name != "nt":
        os.chmod(tmp, 0o600)
    os.replace(tmp, target)


def provision_local_root(
    root: Path,
    daemons: list[str],
    *,
    apply: bool,
    rotate: bool,
    check_perms: bool = True,
) -> list[ProvisionEntry]:
    results: list[ProvisionEntry] = []
    for daemon in daemons:
        rel = DAEMON_PIN_PATHS[daemon].lstrip("/")
        target = root / rel
        if target.exists():
            try:
                raw = target.read_bytes()
            except OSError as exc:
                results.append(
                    ProvisionEntry(daemon, str(target), "ERROR_IO", False, f"read_failed:{exc.errno}")
                )
                continue
            if not is_valid_pin_bytes(raw):
                results.append(
                    ProvisionEntry(
                        daemon,
                        str(target),
                        "ERROR_INVALID_EXISTING",
                        False,
                        "existing_pin_malformed_refusing_overwrite",
                    )
                )
                continue
            if check_perms:
                perm_err = _check_posix_perms_safe(target)
                if perm_err is not None:
                    results.append(
                        ProvisionEntry(
                            daemon,
                            str(target),
                            "ERROR_INVALID_EXISTING",
                            False,
                            perm_err,
                        )
                    )
                    continue
            if not rotate:
                results.append(
                    ProvisionEntry(daemon, str(target), "KEEP_EXISTING", False, "preserved_valid_pin")
                )
                continue
            if apply:
                _write_secret_file_atomic(target, generate_random_pin_bytes())
                results.append(
                    ProvisionEntry(daemon, str(target), "ROTATE", True, "rotated_with_0600")
                )
            else:
                results.append(
                    ProvisionEntry(daemon, str(target), "ROTATE", False, "dry_run_would_rotate")
                )
        else:
            if apply:
                _write_secret_file_atomic(target, generate_random_pin_bytes())
                results.append(
                    ProvisionEntry(daemon, str(target), "CREATE_NEW", True, "created_with_0600")
                )
            else:
                results.append(
                    ProvisionEntry(daemon, str(target), "CREATE_NEW", False, "dry_run_would_create")
                )
    return results


def _ftp_read_optional(ftp: ftplib.FTP, remote_path: str) -> bytes | None:
    buf = io.BytesIO()
    try:
        ftp.retrbinary(f"RETR {remote_path}", buf.write)
        return buf.getvalue()
    except ftplib.error_perm as exc:
        if str(exc).startswith("550"):
            return None
        raise


def _ftp_ensure_dir(ftp: ftplib.FTP, remote_dir: str) -> None:
    parts = [p for p in remote_dir.split("/") if p]
    cur = ""
    for part in parts:
        cur += "/" + part
        try:
            ftp.mkd(cur)
        except ftplib.error_perm:
            pass


def provision_ftp(
    host: str,
    port: int,
    daemons: list[str],
    *,
    apply: bool,
    rotate: bool,
    timeout: float = 10.0,
) -> list[ProvisionEntry]:
    results: list[ProvisionEntry] = []
    with ftplib.FTP() as ftp:
        ftp.connect(host, port, timeout=timeout)
        ftp.login()
        for daemon in daemons:
            remote_path = DAEMON_PIN_PATHS[daemon]
            remote_dir = remote_path.rsplit("/", 1)[0]
            try:
                existing = _ftp_read_optional(ftp, remote_path)
            except Exception as exc:
                results.append(
                    ProvisionEntry(daemon, remote_path, "ERROR_IO", False, f"ftp_read_failed:{type(exc).__name__}")
                )
                continue

            if existing is not None:
                if not is_valid_pin_bytes(existing):
                    results.append(
                        ProvisionEntry(
                            daemon,
                            remote_path,
                            "ERROR_INVALID_EXISTING",
                            False,
                            "existing_pin_malformed_refusing_overwrite",
                        )
                    )
                    continue
                if not rotate:
                    results.append(
                        ProvisionEntry(daemon, remote_path, "KEEP_EXISTING", False, "preserved_valid_pin")
                    )
                    continue
                if apply:
                    _ftp_ensure_dir(ftp, remote_dir)
                    ftp.storbinary(f"STOR {remote_path}", io.BytesIO(generate_random_pin_bytes()))
                    try:
                        ftp.sendcmd(f"SITE CHMOD 600 {remote_path}")
                    except ftplib.all_errors:
                        pass
                    results.append(
                        ProvisionEntry(daemon, remote_path, "ROTATE", True, "rotated_via_ftp")
                    )
                else:
                    results.append(
                        ProvisionEntry(daemon, remote_path, "ROTATE", False, "dry_run_would_rotate")
                    )
            else:
                if apply:
                    _ftp_ensure_dir(ftp, remote_dir)
                    ftp.storbinary(f"STOR {remote_path}", io.BytesIO(generate_random_pin_bytes()))
                    try:
                        ftp.sendcmd(f"SITE CHMOD 600 {remote_path}")
                    except ftplib.all_errors:
                        pass
                    results.append(
                        ProvisionEntry(daemon, remote_path, "CREATE_NEW", True, "created_via_ftp")
                    )
                else:
                    results.append(
                        ProvisionEntry(daemon, remote_path, "CREATE_NEW", False, "dry_run_would_create")
                    )
    return results


def parse_args(argv: list[str]) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Provision independent per-daemon PINs without printing secrets (Decision 6B)."
    )
    target = p.add_mutually_exclusive_group(required=True)
    target.add_argument("--local-root", type=Path, help="Local staging root directory (e.g. for testing or offline prep).")
    target.add_argument("--ftp-host", type=str, help="PS5 FTP server host (e.g. from PS5_HOST env var).")
    p.add_argument("--ftp-port", type=int, default=2121, help="PS5 FTP server port (default: 2121).")
    p.add_argument(
        "--daemons",
        nargs="+",
        choices=sorted(DAEMON_PIN_PATHS.keys()),
        default=sorted(DAEMON_PIN_PATHS.keys()),
        help="Subset of daemons to provision (default: all on-console daemons).",
    )
    p.add_argument("--apply", action="store_true", help="Actually write new/rotated PINs. Without this flag, runs in dry-run simulation mode.")
    p.add_argument("--dry-run", action="store_true", help="Explicitly force simulation mode (never writes).")
    p.add_argument("--rotate", action="store_true", help="Rotate existing valid PINs (default preserves existing valid PINs).")
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    apply = bool(args.apply and not args.dry_run)
    if args.local_root is not None:
        entries = provision_local_root(args.local_root, args.daemons, apply=apply, rotate=args.rotate)
    else:
        entries = provision_ftp(args.ftp_host, args.ftp_port, args.daemons, apply=apply, rotate=args.rotate)

    has_error = any(e.action.startswith("ERROR_") for e in entries)
    report = {
        "mode": "apply" if apply else "dry_run",
        "rotate": bool(args.rotate),
        "secrets_printed": False,
        "ok": not has_error,
        "entries": [e.to_dict() for e in entries],
    }
    print(json.dumps(report, indent=2))
    return 1 if has_error else 0


if __name__ == "__main__":
    raise SystemExit(main())
