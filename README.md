# PS5 MCP Suite — Roadmap & Ecossistema

> Suíte modular de servidores **MCP (Model Context Protocol)** e payloads nativos para desenvolvimento, depuração, validação visual e automação de homebrews e jogos em PS5 desbloqueado (**FW 1.00–14.42**) assistidos por agentes de IA (Claude, Codex, Antigravity e outros clientes MCP).

🌐 **Página interativa (GitHub Pages — 9 idiomas):** https://renan-marcel.github.io/ps5-mcp-suite/

## Arquitetura do Loop Autônomo de IA no PS5

```text
                ┌────────────────────────────────────────────────────┐
                │          Agente de IA (Claude / Codex / Agy)       │
                └─────┬─────────────┬──────────────┬────────────┬────┘
                      │ MCP         │ MCP          │ MCP        │ MCP
                      ▼             ▼              ▼            ▼
              ┌──────────────┐ ┌──────────────┐ ┌────────────┐ ┌──────────────┐
              │ ps5launcher  │ │ps5-screen-mcp│ │ps5debug-mcp│ │ps5-input-mcp │
              │  Execução    │ │ Visão & Áudio│ │   Debug    │ │   Controle   │
              └──────┬───────┘ └──────┬───────┘ └─────┬──────┘ └──────┬───────┘
                     │                │               │               │
                     └────────────────┴───────┬───────┴───────────────┘
                                              ▼
                                  PS5 (Payloads Nativos)
                         [Start/Stop -> Ver Tela -> Inspecionar Memória -> Jogar]
```

## Status da Suíte — Todos Disponíveis (19 / 19)

| Projeto | Domínio | Stack | Firmware | Versão | Status | Repositório |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **ps5-mcp-core** | Biblioteca base compartilhada: motor MCP Streamable HTTP (`2025-03-26`), streaming 2-passadas zero-heap, HTTP/1.1, JSON-RPC, PIN + lockout e runtime PS5 | **Rust `no_std`** (`PS5_PayloadSDK`) | `1.00–14.42` | `v0.2.0` | ✅ Disponível | [renan-marcel/ps5-mcp-core](https://github.com/renan-marcel/ps5-mcp-core) |
| **ps5launcher** | Ciclo de vida de títulos e payloads com **MCP Streamable HTTP nativo no PS5 (`/mcp`)** + página web | **C + Rust** (`ps5-mcp-core`) | `1.00–14.42` | `v0.3.1` | ✅ Disponível | [renan-marcel/ps5launcher](https://github.com/renan-marcel/ps5launcher) |
| **ps5-screen-mcp** | Screenshots live, burst, gravação MP4 (720p–4K, H.264/HEVC + áudio), crop e inspeção temporal | C (`libSceAvcap2`) + Python MCP | `4.00–14.42` | `v0.3.1` | ✅ Disponível | [renan-marcel/ps5-screen-mcp](https://github.com/renan-marcel/ps5-screen-mcp) |
| **ps5debug-mcp** | Debugger standalone em Rust `no_std` (`:9094/mcp`) + **GDBServer RSP (`:2159`)** + DWARF (`:8794`) + guardas HV/XOM 14.x | **Rust `no_std`** (`ps5-mcp-core`) + Host DWARF | `3.00–14.42` | `v0.2.1` | ✅ Disponível | [renan-marcel/ps5debug-mcp](https://github.com/renan-marcel/ps5debug-mcp) |
| **ps5-input-mcp** | **Servidor MCP Streamable HTTP rodando direto no PS5** (`/mcp`) + DualSense Web (`/`) via `/dev/hid` (zero instalação no PC) | **Rust `no_std`** (`ps5-mcp-core` + `PS5_PayloadSDK`) | `1.00–14.42` | `v0.4.1` | ✅ Disponível | [renan-marcel/ps5-input-mcp](https://github.com/renan-marcel/ps5-input-mcp) |
| **ps5-fs-mcp** | **MCP nativo no PS5 (`ps5-fsd.elf`, `:9097`)** + File Browser Web com raízes seguras, escrita atômica, SHA-256 puro e bloqueio de `pin.txt` | **Rust `no_std`** (`ps5-mcp-core` + `PS5_PayloadSDK`) | `1.00–14.42` | `v0.1.1` | ✅ Disponível | [renan-marcel/ps5-fs-mcp](https://github.com/renan-marcel/ps5-fs-mcp) |
| **ps5-crash-mcp** | Simbolizador DWARF puro em Rust no PC (`ps5-crash-symbolizer`, `:8798`/CLI) para relatórios do `ps5-log-mcp` (`ps5-crashd.elf` *deprecated*) | **Rust puro** (`ps5-mcp-core`) | Host PC (All FWs) | `v0.2.1` | ✅ Disponível | [renan-marcel/ps5-crash-mcp](https://github.com/renan-marcel/ps5-crash-mcp) |
| **ps5-visual-diff-mcp** | Motor 100% Rust de regressão visual (PSNR, SSIM 8x8, `ignore_rects`, flicker em bursts, golden suite e heatmaps PNG em `ImageContent`) | **Rust puro** (`ps5-mcp-core` + `image`) | Host PC (All FWs) | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-visual-diff-mcp](https://github.com/renan-marcel/ps5-visual-diff-mcp) |
| **ps5-perf-mcp** | **MCP nativo no PS5 (`ps5-perfd.elf`, `:9099`)** + Web Dashboard com RAM direta/flexível, temperatura CPU/SoC anulável, top processos RSS e detector de leaks | **Rust `no_std`** (`ps5-mcp-core` + `PS5_PayloadSDK`) | `1.00–14.42` | `v0.1.2` | ✅ Disponível | [renan-marcel/ps5-perf-mcp](https://github.com/renan-marcel/ps5-perf-mcp) |
| **ps5-log-mcp** | **Dono único de `/dev/klog` no PS5 (`ps5-logd.elf`, `:9100`)** + CrashDetector BSS (10 tools `ps5_log_*` + `ps5_crash_*`) + Web UI Logs & Crashes | **Rust `no_std`** (`ps5-mcp-core` + `ps5-crash-parse`) | `1.00–14.42` | `v0.2.1` | ✅ Disponível | [renan-marcel/ps5-log-mcp](https://github.com/renan-marcel/ps5-log-mcp) |
| **ps5-pkg-mcp** | Servidor MCP 100% Rust (`:8799/mcp` + Web UI + stdio) para lint de `param.json`, auditoria ELF64/PNG, staging `MANIFEST.sha256`, diff de builds e deploy FTP | **Rust puro** (`ps5-mcp-core`) | Host PC (All FWs) | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-pkg-mcp](https://github.com/renan-marcel/ps5-pkg-mcp) |

## Novos Módulos — Fases 4 & 5 (8 · Disponíveis v0.1.0)

| Projeto | Fase | Domínio | Stack Prevista | Status |
| :--- | :---: | :--- | :--- | :---: |
| **[ps5-qa-mcp](https://github.com/renan-marcel/ps5-qa-mcp)** | Fase 4 | Orquestrador declarativo de cenários E2E em hardware real (lança, testa input/visão/klog/RAM e gera relatórios HTML/JUnit) | Rust puro (Host PC) | ✅ Disponível (`v0.1.0`) |
| **[ps5-trace-mcp](https://github.com/renan-marcel/ps5-trace-mcp)** | Fase 4 | Profiler de frame-time (FPS, p50/p95/p99, 1% lows, stutters), spans CPU/GPU e exportação Perfetto | Rust `no_std` + Host PC | ✅ Disponível (`v0.1.0`) |
| **[ps5-shader-mcp](https://github.com/renan-marcel/ps5-shader-mcp)** | Fase 4 | Compilação GLSL/HLSL/WGSL → SPIR-V, `spirv-val`, reflexão de bindings e hot-reload para Vulkan/RADV | Rust puro (Host PC) | ✅ Disponível (`v0.1.0`) |
| **[ps5-audio-mcp](https://github.com/renan-marcel/ps5-audio-mcp)** | Fase 4 | Microfone DualSense/sistema sob demanda (`UserService` + `libSceAudioIn`), diagnóstico de módulos e analisador FFT/espectrograma PNG (`ImageContent`) no host (AVCap2 exclusivo do `ps5-shotd`) | Rust `no_std` + Host PC | ✅ Disponível (`v0.1.1`) |
| **[ps5-elf-mcp](https://github.com/renan-marcel/ps5-elf-mcp)** | Fase 5 | Auditoria estática de ELFs/SELF/PRX, resolução de NIDs, orçamento `.bss`/`.data` e checagem de compatibilidade multi-FW | Rust puro (Host PC) | ✅ Disponível (`v0.1.0`) |
| **[ps5-title-mcp](https://github.com/renan-marcel/ps5-title-mcp)** | Fase 5 | Gestão on-console paginada de títulos nativos (`PPSAxxxxx`), detecção USB via `st_dev` (`/mnt/usb0..3`), SHA-256 e staging seguro para `ShadowMountPlus` | Rust `no_std` (PS5) | ✅ Disponível (`v0.1.1`) |
| **[ps5-save-mcp](https://github.com/renan-marcel/ps5-save-mcp)** | Fase 5 | Snapshots, diff e rollback determinístico de savegames, configs e caches entre rodadas de teste | Rust `no_std` (PS5) | ✅ Disponível (`v0.1.1`) |
| **[ps5-sysprobe-mcp](https://github.com/renan-marcel/ps5-sysprobe-mcp)** | Fase 5 | Diagnóstico de hardware, VideoOut sob demanda, armazenamento com `st_dev` (`/mnt/usb0..3`), `.sprx` carregados sem efeitos colaterais e probe multi-FW | Rust `no_std` (PS5) | ✅ Disponível (`v0.1.1`) |

## Padrões Compartilhados da Suíte

Todos os servidores da suíte seguem um conjunto consistente de garantias de segurança e ergonomia:

- **PIN persistido de 6 dígitos** salvo no console com permissão `0600` e bloqueio de 30s após 5 tentativas inválidas.
- **Teardown determinístico** de recursos nativos (capture handles, `/dev/hid` virtual pads, sessões de debug) em desconexão, erro ou `SIGTERM`/`SIGINT`.
- **Modo silencioso opcional** (`--quiet` ou arquivo marcador) para suprimir o toast de inicialização na TV.
- **Multi-console opcional e parametrizado** (`PS5_TARGETS` / `PS5_TARGETS_FILE`), mantendo o modo simples (`PS5_HOST` + PIN) por padrão.
- **Builds reprodutíveis em Docker + GitHub Actions** com verificação automática de versão e `SHA256SUMS` nas releases.

Veja o plano detalhado em [ROADMAP.md](ROADMAP.md), o guia completo das ferramentas em [SUITE_GUIDE.md](SUITE_GUIDE.md) e os conflitos/decisões técnicas em aberto em [CONFLICTS.md](CONFLICTS.md).

## Licença

[GPL-3.0-only](LICENSE.txt)
