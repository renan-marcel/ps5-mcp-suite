"""Unit tests for scripts/provision_pins.py (Decision 6B)."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

SUITE_ROOT = Path(__file__).resolve().parents[1]
SCRIPT = SUITE_ROOT / "scripts" / "provision_pins.py"
sys.path.insert(0, str(SUITE_ROOT / "scripts"))

import provision_pins as pp  # noqa: E402


def test_dry_run_creates_nothing_and_prints_no_secrets(tmp_path: Path) -> None:
    proc = subprocess.run(
        [sys.executable, str(SCRIPT), "--local-root", str(tmp_path), "--daemons", "ps5-title-mcp", "ps5-sysprobe-mcp"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr
    report = json.loads(proc.stdout)
    assert report["mode"] == "dry_run"
    assert report["secrets_printed"] is False
    assert all(e["action"] == "CREATE_NEW" and e["applied"] is False for e in report["entries"])
    assert not (tmp_path / "data" / "ps5-title-mcp" / "pin.txt").exists()


def test_apply_creates_independent_pins_preserves_existing_and_never_prints_secrets(tmp_path: Path) -> None:
    daemons = ["ps5-title-mcp", "ps5-sysprobe-mcp", "ps5-save-mcp"]
    proc = subprocess.run(
        [sys.executable, str(SCRIPT), "--local-root", str(tmp_path), "--daemons", *daemons, "--apply"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr
    report = json.loads(proc.stdout)
    assert report["mode"] == "apply"
    assert report["ok"] is True

    pins: list[str] = []
    for d in daemons:
        p = tmp_path / pp.DAEMON_PIN_PATHS[d].lstrip("/")
        assert p.is_file()
        raw = p.read_bytes()
        assert pp.is_valid_pin_bytes(raw)
        pin_str = raw.decode("ascii").strip()
        assert pin_str not in proc.stdout
        assert pin_str not in proc.stderr
        pins.append(pin_str)

    # Second run without --rotate MUST preserve every existing PIN untouched
    proc2 = subprocess.run(
        [sys.executable, str(SCRIPT), "--local-root", str(tmp_path), "--daemons", *daemons, "--apply"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc2.returncode == 0
    rep2 = json.loads(proc2.stdout)
    assert all(e["action"] == "KEEP_EXISTING" and e["applied"] is False for e in rep2["entries"])
    for d, old_pin in zip(daemons, pins):
        p = tmp_path / pp.DAEMON_PIN_PATHS[d].lstrip("/")
        assert p.read_text(encoding="ascii").strip() == old_pin


def test_malformed_existing_pin_fails_without_overwrite(tmp_path: Path) -> None:
    bad = tmp_path / "data" / "ps5-title-mcp" / "pin.txt"
    bad.parent.mkdir(parents=True, exist_ok=True)
    bad.write_text("NOT-A-PIN\n", encoding="ascii")
    if os.name != "nt":
        os.chmod(bad, 0o600)

    proc = subprocess.run(
        [sys.executable, str(SCRIPT), "--local-root", str(tmp_path), "--daemons", "ps5-title-mcp", "--apply", "--rotate"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 1
    rep = json.loads(proc.stdout)
    assert rep["ok"] is False
    assert rep["entries"][0]["action"] == "ERROR_INVALID_EXISTING"
    assert bad.read_text(encoding="ascii") == "NOT-A-PIN\n"
