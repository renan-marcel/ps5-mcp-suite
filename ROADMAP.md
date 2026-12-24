# Roadmap — PS5 MCP Suite

Este documento organiza a evolução da suíte de ferramentas MCP para desenvolvimento de homebrews, drivers gráficos (como Vulkan/RADV) e jogos no PS5.

---

## Fase 1 — Fundação do Loop Autônomo & MCP Nativo no PS5 (Concluída ✅)

A base compartilhada em Rust + os quatro pilares que permitem a um agente de IA **executar**, **enxergar**, **depurar** e **controlar** um jogo no PS5 sem intervenção manual:

0. **`ps5-mcp-core`** (`v0.1.0`, **Rust `#![no_std]` sobre `PS5_PayloadSDK`**) — Motor compartilhado de **MCP Streamable HTTP (`2025-03-26`)**, HTTP/1.1, JSON-RPC zero-allocation, `AuthGuard` (PIN + lockout 30s) e runtime de daemon PS5 usado por `ps5-input-mcp`, `ps5launcher` e todos os novos MCPs da suíte.
1. **`ps5launcher`** (`v0.3.0`, **C + Rust `ps5-mcp-core`**) — Agora serve **MCP Streamable HTTP nativo direto no PS5 (`http://<ip>:8744/mcp`)** sem instalar Python no PC, mantendo a página web, controle de títulos (`start`/`stop`), payloads, processos e eventos.
2. **`ps5-screen-mcp`** (`v0.3.0`) — Captura live sem UI via `libSceAvcap2` (FW 4.xx–13.xx), screenshots, crop, burst, gravação assíncrona MP4 (720p/1080p/1440p/4K, H.264/HEVC + áudio AAC), inspeção temporal e multi-console opcional. *(Próximo alvo de migração para `ps5-mcp-core` + `ImageContent` direto no PS5.)*
3. **`ps5debug-mcp`** — Leitura/escrita de memória, inspeção de threads, registradores e breakpoints em tempo real. *(Próximo alvo para daemon Rust `ps5-mcp-core` + `iced-x86` direto no console.)*
4. **`ps5-input-mcp`** (`v0.4.0`, **100% Rust sobre `ps5-mcp-core` + `PS5_PayloadSDK`**) — Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9096/mcp`) + Controle DualSense Web (`/`) + injeção `/dev/hid` sem popup de usuário.

---

## Fase 2 — Observabilidade, Arquivos e Regressão Visual (Concluída ✅)

5. **`ps5-fs-mcp`** (`v0.1.0`, **100% Rust `no_std` — `ps5-fsd.elf` `:9097`**) ✅
   - Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9097/mcp` + Web File Browser `/`) com 4 raízes seguras (`data`, `temp`, `homebrew`, `downloads`), escrita atômica, SHA-256 puro em Rust, bloqueio de traversal/`pin.txt` e confirmação obrigatória para exclusão.
6. **`ps5-crash-mcp`** (`v0.1.0`, **100% Rust — `ps5-crashd.elf` + `ps5-crash-symbolizer`**) ✅
   - Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9098/mcp` + Web Crash Viewer `/`) varrendo `/data/crash`, `/user/temp`, `/data/ps5-crash-mcp` e `/data/ps5launcher` + tail não-bloqueante de `/dev/klog` e extração de sinais/registradores/endereços com rebase ASLR.
   - Companion host puro em Rust (`ps5-crash-symbolizer`, CLI + MCP) resolvendo endereços contra ELFs DWARF locais via `llvm-symbolizer` / `addr2line`.
7. **`ps5-visual-diff-mcp`** (`v0.1.0`, **100% Rust puro — Streamable HTTP `:8797` + Web UI + stdio**) ✅
   - Comparação de frames contra *golden images* (PSNR, SSIM 8x8 em luminância, `changed_bbox`, HUD `ignore_rects`), detector de flicker/black-frames em bursts, estatísticas RGB/luma por região e mapas de calor PNG retornados diretamente como MCP `ImageContent`.

---

## Fase 3 — Performance, Logs em Tempo Real e Empacotamento (Concluída ✅)

8. **`ps5-perf-mcp`** (`v0.1.0`, **100% Rust `no_std` — `ps5-perfd.elf` `:9099`**) ✅
   - Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9099/mcp`) + Web Dashboard (`/`) com RAM direta/flexível (`ps5_memory_info_query`), temperatura CPU/SoC, top processos por RSS (`sysctl KERN_PROC_PROC`), ring buffer de 64 amostras e diff de baseline com alerta de memory leak.
9. **`ps5-log-mcp`** (`v0.1.0`, **100% Rust `no_std` — `ps5-logd.elf` `:9100`**) ✅
   - Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9100/mcp` + Web Live Tail `/`) drenando `/dev/klog` em `O_NONBLOCK` para ring buffer circular de 256 linhas em BSS (zero SSD), com cursores `since_seq`, filtros por severidade e marcadores `[MARK]`.
10. **`ps5-pkg-mcp`** (`v0.1.0`, **100% Rust puro — Streamable HTTP `:8799` + Web UI + stdio**) ✅
    - Validador de `param.json`, auditoria de `eboot.bin` (ELF64/x86_64) e cabeçalhos PNG, staging determinístico com `MANIFEST.sha256`, comparador de builds por SHA-256 e deploy FTP passivo direto para o PS5 (`ftpsrv.elf`).

---

## Evoluções Transversais da Suíte

- **Adoção crescente de Rust (`renan-marcel/PS5_PayloadSDK`)**: payloads `no_std` seguros em memória e servidores MCP em binário nativo único (sem precisar gerenciar virtualenv Python em clientes finais).
- **Orquestração multi-console**: perfil unificado de alvos (`PS5_TARGETS_FILE`) compartilhável entre todos os MCPs da suíte para testar matrizes de firmware (ex.: FW 4.03 + 10.20 + 13.60 em paralelo).
- **Cenários E2E declarativos**: combinar `ps5launcher` + `ps5-input-mcp` + `ps5-screen-mcp` + `ps5-visual-diff-mcp` para suítes de testes automatizados de jogos e homebrews.
