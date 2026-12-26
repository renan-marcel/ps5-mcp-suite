# Roadmap — PS5 MCP Suite

Este documento organiza a evolução da suíte de ferramentas MCP para desenvolvimento de homebrews, drivers gráficos (como Vulkan/RADV) e jogos no PS5 (**FW 1.00–14.42**).

---

## Fase 1 — Fundação do Loop Autônomo & MCP Nativo no PS5 (Concluída ✅)

A base compartilhada em Rust + os quatro pilares que permitem a um agente de IA **executar**, **enxergar**, **depurar** e **controlar** um jogo no PS5 sem intervenção manual:

0. **`ps5-mcp-core`** (`v0.1.0`, **Rust `#![no_std]` sobre `PS5_PayloadSDK`**) — Motor compartilhado de **MCP Streamable HTTP (`2025-03-26`)**, HTTP/1.1, JSON-RPC zero-allocation, `AuthGuard` (PIN + lockout 30s) e runtime de daemon PS5 usado em toda a suíte.
1. **`ps5launcher`** (`v0.3.1`, **C + Rust `ps5-mcp-core`**, FW `1.00–14.42`) — Serve **MCP Streamable HTTP nativo direto no PS5 (`http://<ip>:8744/mcp`)** sem instalar Python no PC, mantendo a página web, controle de títulos (`start`/`stop`), payloads, processos e eventos.
2. **`ps5-screen-mcp`** (`v0.3.1`, FW `4.00–14.42`) — Captura live sem UI via `libSceAvcap2` multi-layout (`0x230–0x2e8`), screenshots, crop, burst, gravação assíncrona MP4 (720p/1080p/1440p/4K, H.264/HEVC + áudio AAC), inspeção temporal e multi-console opcional.
3. **`ps5debug-mcp`** (`v0.2.1`, **Rust `no_std` + GDBServer + DWARF**, FW `3.00–14.42`) — Debugger standalone direto no PS5 (`:9094/mcp` + Web UI + GDBServer RSP `:2159` + companion DWARF `:8794`) com disassembly x86-64, breakpoints, watchpoints, tracepoints, crash dumps e guardas HV DR / XOM `sigtramp_alias` para FW `14.00–14.42`.
4. **`ps5-input-mcp`** (`v0.4.1`, **100% Rust sobre `ps5-mcp-core` + `PS5_PayloadSDK`**, FW `1.00–14.42`) — Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9096/mcp`) + Controle DualSense Web (`/`) + injeção `/dev/hid` sem popup de usuário.

---

## Fase 2 — Observabilidade, Arquivos e Regressão Visual (Concluída ✅)

5. **`ps5-fs-mcp`** (`v0.1.1`, **100% Rust `no_std` — `ps5-fsd.elf` `:9097`**, FW `1.00–14.42`) ✅
   - Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9097/mcp` + Web File Browser `/`) com 4 raízes seguras (`data`, `temp`, `homebrew`, `downloads`), escrita atômica, SHA-256 puro em Rust, bloqueio de traversal/`pin.txt` e confirmação obrigatória para exclusão.
6. **`ps5-crash-mcp`** (`v0.2.1`, **Rust puro — `ps5-crash-symbolizer` `:8798`/CLI + `ps5-crashd.elf` deprecated**) ✅
   - Companion host puro em Rust (`ps5-crash-symbolizer`) que simboliza endereços dos relatórios capturados pelo `ps5-log-mcp` (`:9100`) contra ELFs DWARF locais via `llvm-symbolizer` / `addr2line`.
7. **`ps5-visual-diff-mcp`** (`v0.1.0`, **100% Rust puro — Streamable HTTP `:8797` + Web UI + stdio**) ✅
   - Comparação de frames contra *golden images* (PSNR, SSIM 8x8 em luminância, `changed_bbox`, HUD `ignore_rects`), detector de flicker/black-frames em bursts, estatísticas RGB/luma por região e mapas de calor PNG retornados diretamente como MCP `ImageContent`.

---

## Fase 3 — Performance, Logs em Tempo Real e Empacotamento (Concluída ✅)

8. **`ps5-perf-mcp`** (`v0.1.1`, **100% Rust `no_std` — `ps5-perfd.elf` `:9099`**, FW `1.00–14.42`) ✅
   - Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9099/mcp`) + Web Dashboard (`/`) com RAM direta/flexível (`ps5_memory_info_query`), temperatura CPU/SoC, top processos por RSS (`sysctl KERN_PROC_PROC`), ring buffer de 64 amostras e diff de baseline com alerta de memory leak.
9. **`ps5-log-mcp`** (`v0.2.1`, **100% Rust `no_std` — `ps5-logd.elf` `:9100`, dono único de `/dev/klog`**, FW `1.00–14.42`) ✅
   - Servidor MCP Streamable HTTP nativo no PS5 (`http://<ip>:9100/mcp` + Web UI com abas Logs & Crashes) unificando `LogRing` (256 linhas BSS) e `CrashDetector` (16 relatórios FIFO com 32+32 linhas + `[MARK]`, todas as 10 tools `ps5_log_*` e `ps5_crash_*`, zero heap, zero SSD por padrão).
10. **`ps5-pkg-mcp`** (`v0.1.0`, **100% Rust puro — Streamable HTTP `:8799` + Web UI + stdio**) ✅
    - Validador de `param.json`, auditoria de `eboot.bin` (ELF64/x86_64) e cabeçalhos PNG, staging determinístico com `MANIFEST.sha256`, comparador de builds por SHA-256 e deploy FTP passivo direto para o PS5 (`ftpsrv.elf`).

---

## Fase 4 — Gráficos, Profiling, Áudio & QA Automatizado (Planejada 🗓️)

11. **`ps5-qa-mcp`** *(Planejado — Rust puro, Host PC `:8800/mcp` + Web UI + CLI)* 🗓️
    - Orquestrador de cenários E2E declarativos em TOML/YAML sobre hardware real: lança título/payload, sincroniza por visão (`ps5-screen-mcp`/`ps5-visual-diff-mcp`), executa macros de DualSense (`ps5-input-mcp`), valida ausência de crashes no `ps5-log-mcp` e leaks no `ps5-perf-mcp`, e exporta relatórios HTML/JUnit reproduzíveis.
12. **`ps5-trace-mcp`** *(Planejado — crate `no_std` + Host PC `:8801/mcp` + UDP)* 🗓️
    - Profiler leve de frame-time e spans CPU/GPU para jogos e Vulkan/RADV: mede FPS, p50/p95/p99, 1% lows, stutters (> 16.6 ms), hotspots por span (`vkQueueSubmit`, compilação de shader, física, IO), comparação antes/depois e exportação compatível com Perfetto / Chrome Tracing.
13. **`ps5-shader-mcp`** *(Planejado — Rust puro, Host PC `:8802/mcp`)* 🗓️
    - Compilação GLSL/HLSL/WGSL → SPIR-V, validação com `spirv-val`, reflexão automática de descriptor sets e push constants, diff de variantes SPIR-V e hot-reload automático no PS5 integrado à validação visual.
14. **`ps5-audio-mcp`** *(Planejado — PS5 `no_std` `:9101/mcp` + Host PC `:8803`)* 🗓️
    - Captura de áudio PCM de saída (recurso `182` / `libSceAvcap2`) e suporte a probe do microfone do DualSense, medindo RMS, pico dBFS, silêncio, clipping, dropouts/crackling e devolvendo espectrogramas PNG como MCP `ImageContent`.

---

## Fase 5 — Ferramentas Avançadas de Binários, Títulos & Ambiente (Planejada 🗓️)

15. **`ps5-elf-mcp`** *(Planejado — Rust puro, Host PC `:8804/mcp` + CLI)* 🗓️
    - Auditoria estática de binários ELF/SELF/PRX do PS5: orçamento de seções (`.text`/`.data`/`.bss`), tradução de NIDs para nomes legíveis, checagem de compatibilidade de símbolos entre firmwares e bloat diff função a função entre builds.
16. **`ps5-title-mcp`** *(Planejado — Rust `no_std`, PS5 `:9102/mcp` + Web UI)* 🗓️
    - Gestão on-console de títulos nativos (`PPSAxxxxx`), dispositivos USB (`/mnt/usb0`), espaço livre em `/data` e `/user`, validação de checksums (`eboot.bin`, `libc.prx`, `param.json`, `icon0.png`) e staging para `ShadowMountPlus` / loaders.
17. **`ps5-save-mcp`** *(Planejado — Rust `no_std`, PS5 `:9103/mcp`)* 🗓️
    - Snapshots nomeados, diff e rollback determinístico de savegames, configs e caches de shaders no console antes e depois de rodadas de testes automatizados.
18. **`ps5-sysprobe-mcp`** *(Planejado — Rust `no_std`, PS5 `:9104/mcp` + Web UI)* 🗓️
    - Expõe via MCP o `probe` de capacidades do `PS5_PayloadSDK`: firmware exato, modo de saída de vídeo (`VideoOut` HDR/VRR/120Hz), módulos `.sprx` carregados, limites reais de memória direta/flexível e perfil do sistema para depuração multi-firmware.

---

## Evoluções Transversais da Suíte

- **Adoção crescente de Rust (`renan-marcel/PS5_PayloadSDK`)**: payloads `no_std` seguros em memória e servidores MCP em binário nativo único (sem precisar gerenciar virtualenv Python em clientes finais).
- **Orquestração multi-console**: perfil unificado de alvos (`PS5_TARGETS_FILE`) compartilhável entre todos os MCPs da suíte para testar matrizes de firmware (ex.: FW 4.03 + 10.20 + 13.60 + 14.42 em paralelo).
- **CI contínuo em hardware real**: combinar toda a suíte via `ps5-qa-mcp` para regressões noturnas automatizadas de homebrews, emuladores e drivers Vulkan/RADV.
