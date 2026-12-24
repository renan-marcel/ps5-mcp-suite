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
| **ps5-fs-mcp** | Sistema de arquivos do console (logs, shaders, saves, configs, diff e tail) | Rust (`PS5_PayloadSDK`) | — | 🗺️ Planejado | *Em breve* |
| **ps5-crash-mcp** | Triagem automática de crashes, dumps, callstacks e simbolização com `addr2line`/`llvm-symbolizer` | Rust | — | 🗺️ Planejado | *Em breve* |
| **ps5-visual-diff-mcp** | Regressão visual (SSIM / perceptual diff / golden screenshots) sobre `ps5-screen-mcp` | Rust / Python | — | 🗺️ Planejado | *Em breve* |
| **ps5-perf-mcp** | Telemetria de frame time, FPS, uso de RAM direta/flexível, temperatura e GPU/RADV | Rust (`PS5_PayloadSDK`) | — | 🗺️ Planejado | *Em breve* |
| **ps5-log-mcp** | Stream estruturado de logs (`stdout`/`stderr`, klog, syslog e filtros por título) | Rust | — | 🗺️ Planejado | *Em breve* |
| **ps5-pkg-mcp** | Empacotamento, validação de manifesto (`param.json`), assinatura e instalação de homebrew `.pkg` | Rust | — | 🗺️ Planejado | *Em breve* |

## Padrões Compartilhados da Suíte

Todos os servidores da suíte seguem um conjunto consistente de garantias de segurança e ergonomia:

- **PIN persistido de 6 dígitos** salvo no console com permissão `0600` e bloqueio de 30s após 5 tentativas inválidas.
- **Teardown determinístico** de recursos nativos (capture handles, `/dev/hid` virtual pads, sessões de debug) em desconexão, erro ou `SIGTERM`/`SIGINT`.
- **Modo silencioso opcional** (`--quiet` ou arquivo marcador) para suprimir o toast de inicialização na TV.
- **Multi-console opcional e parametrizado** (`PS5_TARGETS` / `PS5_TARGETS_FILE`), mantendo o modo simples (`PS5_HOST` + PIN) por padrão.
- **Builds reprodutíveis em Docker + GitHub Actions** com verificação automática de versão e `SHA256SUMS` nas releases.

Veja o plano detalhado em [ROADMAP.md](ROADMAP.md).

## Licença

[GPL-3.0-only](LICENSE.txt)
