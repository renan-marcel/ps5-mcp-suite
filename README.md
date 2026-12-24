# PS5 MCP Suite — Roadmap & Ecossistema

> Suíte modular de servidores **MCP (Model Context Protocol)** e payloads nativos para desenvolvimento, depuração, validação visual e automação de homebrews e jogos em PS5 desbloqueado assistidos por agentes de IA (Claude, Codex, Antigravity e outros clientes MCP).

🌐 **Página interativa (GitHub Pages):** https://renan-marcel.github.io/ps5-mcp-suite/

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

## Status da Suíte

| Projeto | Domínio | Stack | Versão | Status | Repositório |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ps5-mcp-core** | Biblioteca base compartilhada: motor MCP Streamable HTTP (`2025-03-26`), HTTP/1.1, JSON-RPC, PIN + lockout e runtime PS5 | **Rust `no_std`** (`PS5_PayloadSDK`) | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-mcp-core](https://github.com/renan-marcel/ps5-mcp-core) |
| **ps5launcher** | Ciclo de vida de títulos e payloads com **MCP Streamable HTTP nativo no PS5 (`/mcp`)** + página web | **C + Rust** (`ps5-mcp-core`) | `v0.3.0` | ✅ Disponível | [renan-marcel/ps5launcher](https://github.com/renan-marcel/ps5launcher) |
| **ps5-screen-mcp** | Screenshots live, burst, gravação MP4 (720p–4K, H.264/HEVC + áudio), crop e inspeção temporal | C (`libSceAvcap2`) + Python MCP | `v0.3.0` | ✅ Disponível | [renan-marcel/ps5-screen-mcp](https://github.com/renan-marcel/ps5-screen-mcp) |
| **ps5debug-mcp** | Debug em tempo real: processos, registradores, memória, breakpoints e símbolos | C + Python MCP | `v0.1.x` | ✅ Disponível | [renan-marcel/ps5debug-mcp](https://github.com/renan-marcel/ps5debug-mcp) |
| **ps5-input-mcp** | **Servidor MCP Streamable HTTP rodando direto no PS5** (`/mcp`) + DualSense Web (`/`) via `/dev/hid` (zero instalação no PC) | **Rust `no_std`** (`ps5-mcp-core` + `PS5_PayloadSDK`) | `v0.4.0` | ✅ Disponível | [renan-marcel/ps5-input-mcp](https://github.com/renan-marcel/ps5-input-mcp) |
| **ps5-fs-mcp** | **MCP nativo no PS5 (`ps5-fsd.elf`, `:9097`)** + File Browser Web com raízes seguras, escrita atômica, SHA-256 puro e bloqueio de `pin.txt` | **Rust `no_std`** (`ps5-mcp-core` + `PS5_PayloadSDK`) | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-fs-mcp](https://github.com/renan-marcel/ps5-fs-mcp) |
| **ps5-crash-mcp** | **MCP nativo no PS5 (`ps5-crashd.elf`, `:9098`)** para dumps + `/dev/klog` não-bloqueante + simbolizador DWARF local em Rust (`ps5-crash-symbolizer`) | **Rust `no_std`** (`ps5-mcp-core`) + Host Rust | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-crash-mcp](https://github.com/renan-marcel/ps5-crash-mcp) |
| **ps5-visual-diff-mcp** | Motor 100% Rust de regressão visual (PSNR, SSIM 8x8, `ignore_rects`, flicker em bursts, golden suite e heatmaps PNG em `ImageContent`) | **Rust puro** (`ps5-mcp-core` + `image`) | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-visual-diff-mcp](https://github.com/renan-marcel/ps5-visual-diff-mcp) |
| **ps5-perf-mcp** | **MCP nativo no PS5 (`ps5-perfd.elf`, `:9099`)** + Web Dashboard com RAM direta/flexível, temperatura CPU/SoC, top processos RSS e detector de leaks | **Rust `no_std`** (`ps5-mcp-core` + `PS5_PayloadSDK`) | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-perf-mcp](https://github.com/renan-marcel/ps5-perf-mcp) |
| **ps5-log-mcp** | **MCP nativo no PS5 (`ps5-logd.elf`, `:9100`)** + Live Tail Web com ring buffer de 256 linhas em BSS (zero SSD), cursores `since_seq` e marcadores `[MARK]` | **Rust `no_std`** (`ps5-mcp-core` + `PS5_PayloadSDK`) | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-log-mcp](https://github.com/renan-marcel/ps5-log-mcp) |
| **ps5-pkg-mcp** | Servidor MCP 100% Rust (`:8799/mcp` + Web UI + stdio) para lint de `param.json`, auditoria ELF64/PNG, staging `MANIFEST.sha256`, diff de builds e deploy FTP | **Rust puro** (`ps5-mcp-core`) | `v0.1.0` | ✅ Disponível | [renan-marcel/ps5-pkg-mcp](https://github.com/renan-marcel/ps5-pkg-mcp) |

## Padrões Compartilhados da Suíte

Todos os servidores da suíte seguem um conjunto consistente de garantias de segurança e ergonomia:

- **PIN persistido de 6 dígitos** salvo no console com permissão `0600` e bloqueio de 30s após 5 tentativas inválidas.
- **Teardown determinístico** de recursos nativos (capture handles, `/dev/hid` virtual pads, sessões de debug) em desconexão, erro ou `SIGTERM`/`SIGINT`.
- **Modo silencioso opcional** (`--quiet` ou arquivo marcador) para suprimir o toast de inicialização na TV.
- **Multi-console opcional e parametrizado** (`PS5_TARGETS` / `PS5_TARGETS_FILE`), mantendo o modo simples (`PS5_HOST` + PIN) por padrão.
- **Builds reprodutíveis em Docker + GitHub Actions** com verificação automática de versão e `SHA256SUMS` nas releases.

Veja o plano detalhado em [ROADMAP.md](ROADMAP.md) e o guia completo com explicação de todas as 11 ferramentas em [SUITE_GUIDE.md](SUITE_GUIDE.md).

## Licença

[GPL-3.0-only](LICENSE.txt)
