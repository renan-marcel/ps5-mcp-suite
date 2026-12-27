# PS5 MCP Suite — Guia Completo de Referência das Ferramentas

> **Ecossistema completo de servidores MCP (Model Context Protocol) e payloads nativos para desenvolvimento, depuração, validação visual, telemetria e automação assistida por IA em PS5 desbloqueado (FW 3.00–14.42).**
>
> 🌐 **Portal Interativo (9 idiomas):** https://renan-marcel.github.io/ps5-mcp-suite/  
> 🧰 **SDK Base:** https://github.com/renan-marcel/PS5_PayloadSDK

---

## Visão Geral da Arquitetura

A suíte é composta por **19 projetos modulares** (1 biblioteca base compartilhada + 10 servidores MCP) que permitem a agentes de IA (Claude Code, Codex, Antigravity, Cursor, VS Code) operar um ciclo completo de desenvolvimento e QA em hardware real do PS5:

```text
           [ Agente de IA: Claude / Codex / Antigravity / Cursor ]
                                     │
         ┌───────────────────────────┴───────────────────────────┐
         ▼ (Streamable HTTP direto no PS5)                       ▼ (PC Host: Streamable HTTP / stdio)
┌─────────────────────────────────────────┐     ┌───────────────────────────────────────────┐
│  PS5 — Payloads Nativos (.elf)          │     │  PC Host — Processamento & Build          │
│  • ps5launcher      (:8744 /mcp + Web)  │     │  • ps5-screen-mcp      (PC <-> :9095 PS5) │
│  • ps5debug-mcp     (:9094 /mcp + :2159)│     │  • ps5debug-dwarf-mcp  (:8794 /mcp DWARF) │
│  • ps5-input-mcp    (:9096 /mcp + Web)  │     │  • ps5-visual-diff-mcp (:8797 /mcp + Web) │
│  • ps5-fs-mcp       (:9097 /mcp + Web)  │     │  • ps5-crash-symbolizer(:8798 /mcp + CLI) │
│  • ps5-perf-mcp     (:9099 /mcp + Web)  │     │  • ps5-pkg-mcp         (:8799 /mcp + Web) │
│  • ps5-log-mcp      (:9100 /mcp + Web)  │     └───────────────────────────────────────────┘
│    ↳ dono único /dev/klog + crashes     │
└─────────────────────────────────────────┘
```

---

## Tabela Resumo (11 / 11 Projetos)

| # | Projeto | Categoria | Stack | Onde roda | Porta / Endpoint | Versão | Repositório |
| :-: | :--- | :--- | :--- | :---: | :--- | :---: | :--- |
| 0 | **`ps5-mcp-core`** | SDK Base MCP | Rust `no_std` | Biblioteca | — | `v0.1.0` | [renan-marcel/ps5-mcp-core](https://github.com/renan-marcel/ps5-mcp-core) |
| 1 | **`ps5launcher`** | Execução & Ciclo de Vida | C + Rust (`ps5-mcp-core`) | PS5 (`.elf`) | `:8744/mcp` + Web `/` | `v0.3.1` | [renan-marcel/ps5launcher](https://github.com/renan-marcel/ps5launcher) |
| 2 | **`ps5-screen-mcp`** | Visão & Áudio | C (`libSceAvcap2`) + Python | PS5 (`.elf`) + PC | `:9095` (TCP) / MCP | `v0.3.1` | [renan-marcel/ps5-screen-mcp](https://github.com/renan-marcel/ps5-screen-mcp) |
| 3 | **`ps5debug-mcp`** | Debug em Tempo Real + GDBServer | Rust `no_std` (`ps5-mcp-core`) + Host DWARF | PS5 (`.elf`) + PC opcional | `:9094/mcp` + `:2159` GDB + `:8794` DWARF | `v0.2.1` | [renan-marcel/ps5debug-mcp](https://github.com/renan-marcel/ps5debug-mcp) |
| 4 | **`ps5-input-mcp`** | Controle & Automação | Rust `no_std` (`ps5-mcp-core`) | PS5 (`.elf`) | `:9096/mcp` + Web `/` | `v0.4.1` | [renan-marcel/ps5-input-mcp](https://github.com/renan-marcel/ps5-input-mcp) |
| 5 | **`ps5-fs-mcp`** | Sistema de Arquivos | Rust `no_std` (`ps5-mcp-core`) | PS5 (`.elf`) | `:9097/mcp` + Web `/` | `v0.1.1` | [renan-marcel/ps5-fs-mcp](https://github.com/renan-marcel/ps5-fs-mcp) |
| 6 | **`ps5-crash-mcp`** | Simbolizador DWARF & Legacy Crash | Rust puro (`ps5-crash-symbolizer`) + `ps5-crashd` *(deprecated)* | PC (`.exe` / Linux) | `:8798/mcp` + CLI *(PS5 migrado p/ `:9100`)* | `v0.2.1` | [renan-marcel/ps5-crash-mcp](https://github.com/renan-marcel/ps5-crash-mcp) |
| 7 | **`ps5-visual-diff-mcp`** | Regressão Visual | Rust puro (`ps5-mcp-core`) | PC (`.exe` / Linux) | `:8797/mcp` + Web `/` | `v0.1.0` | [renan-marcel/ps5-visual-diff-mcp](https://github.com/renan-marcel/ps5-visual-diff-mcp) |
| 8 | **`ps5-perf-mcp`** | Performance & Telemetria | Rust `no_std` (`ps5-mcp-core`) | PS5 (`.elf`) | `:9099/mcp` + Web `/` | `v0.1.1` | [renan-marcel/ps5-perf-mcp](https://github.com/renan-marcel/ps5-perf-mcp) |
| 9 | **`ps5-log-mcp`** | Logs `/dev/klog` & Triagem de Crashes | Rust `no_std` (`ps5-mcp-core` + `ps5-crash-parse`) | PS5 (`.elf`) | `:9100/mcp` + Web `/` *(10 tools)* | `v0.2.1` | [renan-marcel/ps5-log-mcp](https://github.com/renan-marcel/ps5-log-mcp) |
| 10 | **`ps5-pkg-mcp`** | Empacotamento Homebrew | Rust puro (`ps5-mcp-core`) | PC (`.exe` / Linux) | `:8799/mcp` + Web `/` | `v0.1.0` | [renan-marcel/ps5-pkg-mcp](https://github.com/renan-marcel/ps5-pkg-mcp) |

---

## Descrição Detalhada de Cada Ferramenta

### 0. `ps5-mcp-core` — Fundação Compartilhada em Rust `no_std`
- **Repositório:** https://github.com/renan-marcel/ps5-mcp-core (`v0.1.0`)
- **O que faz:** É a biblioteca compartilhada sem dependências externas que permite rodar servidores **MCP Streamable HTTP (`2025-03-26`)** diretamente dentro do PS5. Fornece parser HTTP/1.1, JSON-RPC 2.0 sem alocação dinâmica (*zero-heap*), autenticação por PIN de 6 dígitos com lockout de 30s após 5 erros, proteção contra *preconnect* de navegadores, toasts na TV, suporte a `--quiet` e envio de `TextContent` e `ImageContent`.
- **Usado por:** `ps5-input-mcp`, `ps5launcher`, `ps5debug-mcp`, `ps5-fs-mcp`, `ps5-crash-mcp`, `ps5-perf-mcp`, `ps5-log-mcp`, `ps5-visual-diff-mcp` e `ps5-pkg-mcp`.

---

### 1. `ps5launcher` — Execução e Ciclo de Vida de Jogos e Payloads
- **Repositório:** https://github.com/renan-marcel/ps5launcher (`v0.3.0`)
- **Endpoint no PS5:** `http://IP_DO_PS5:8744/mcp` · **Web UI:** `http://IP_DO_PS5:8744/`
- **O que faz:** Controla o ciclo de vida completo do console: envia novos payloads `.elf`, inicia ou encerra payloads e títulos instalados (jogos e homebrews por Title ID), lista processos ativos e mantém histórico recente de eventos — com MCP Streamable HTTP nativo no PS5 (via `ps5-mcp-core`) e interface web embarcada.
- **Principais Tools MCP:** `ps5_status`, `ps5_list_processes`, `ps5_recent_events`, `ps5_start_payload`, `ps5_stop_payload`, `ps5_start_title`, `ps5_stop_title`.

---

### 2. `ps5-screen-mcp` — Captura de Tela, Burst e Gravação de Vídeo + Áudio
- **Repositório:** https://github.com/renan-marcel/ps5-screen-mcp (`v0.3.0`)
- **Payload no PS5:** `ps5-shotd.elf` (porta `:9095`) + Servidor MCP Python no PC.
- **O que faz:** Captura screenshots ao vivo, rajadas curtas (*bursts* de 1–3s) e vídeos MP4 (720p, 1080p, 1440p e 4K em H.264/HEVC com áudio AAC) direto do encoder de hardware `libSceAvcap2` (FW 4.xx–13.xx), **sem exibir nenhum popup na TV** e liberando imediatamente o recurso 180. Permite recorte (*crop*) para focar em HUD/contadores de FPS e inspeção temporal de trechos de vídeo.
- **Principais Tools MCP:** `ps5_take_screenshot`, `ps5_get_latest_screenshot`, `ps5_record_burst`, `ps5_start_recording`, `ps5_stop_recording`, `ps5_record_clip`, `ps5_inspect_clip_range`, `ps5_screenshot_status`.

---

### 3. `ps5debug-mcp` — Debugger Standalone em Rust + GDBServer (`:2159`) + DWARF
- **Repositório:** https://github.com/renan-marcel/ps5debug-mcp (`v0.2.0`)
- **Endpoint no PS5:** `http://IP_DO_PS5:9094/mcp` · **Web UI:** `http://IP_DO_PS5:9094/` · **GDBServer RSP:** `IP_DO_PS5:2159` · **Host DWARF (opcional):** `http://127.0.0.1:8794/mcp`
- **O que faz:** Payload Rust `#![no_std]` 100% standalone (`ps5debugd.elf`, zero `ps5debug-NG`, zero injeção em `SceShellCore`, zero abertura de `/dev/klog`) com 25 tools MCP + **GDBServer RSP embutido** para conectar `gdb`/`lldb`/VS Code/IDA/Binary Ninja/Ghidra direto no PS5. Suporta disassembly x86-64 ao vivo (`yaxpeax-x86`), breakpoints condicionais (`0xCC`), data watchpoints de hardware (`DR0–DR3`), tracepoints não-bloqueantes em ring buffer BSS, Memory Inspector (hexdump, tipado, pointer-chain, AOB, snapshots & diff), Register Inspector (GP + RFLAGS decodificado + diff + `DR` + `FPU/XMM`), Crash Dumps automáticos e depuração source-level via `ps5debug-dwarf-mcp`.
- **Principais Tools MCP:** `ps5_debug_status`, `ps5_debug_foreground_app`, `ps5_debug_proc_maps`, `ps5_debug_read_memory`, `ps5_debug_write_memory`, `ps5_debug_pointer_chain`, `ps5_debug_scan_aob`, `ps5_debug_mem_snapshot`, `ps5_debug_disassemble`, `ps5_debug_attach`, `ps5_debug_control`, `ps5_debug_registers`, `ps5_debug_set_breakpoint`, `ps5_debug_set_watchpoint`, `ps5_debug_tracepoints`, `ps5_debug_crash_dump`, `ps5_debug_gdb_server`.

---

### 4. `ps5-input-mcp` — Controle DualSense Virtual & Automação de Gameplay
- **Repositório:** https://github.com/renan-marcel/ps5-input-mcp (`v0.4.0`)
- **Endpoint no PS5:** `http://IP_DO_PS5:9096/mcp` · **DualSense Web:** `http://IP_DO_PS5:9096/`
- **O que faz:** Injeta um controle DualSense virtual diretamente via `/dev/hid` no PS5 **sem exibir a janela de seleção de usuário**. Suporta botões, combos, analógicos, gatilhos L2/R2, touchpad (`1920x1080`), IMU (giroscópio/acelerômetro) e macros de até 64 passos executadas dentro do próprio PS5 (sem jitter de rede), com *deadman safety timer* de 30s e teardown garantido. Inclui um controle DualSense interativo no navegador.
- **Principais Tools MCP:** `ps5_input_status`, `ps5_input_connect`, `ps5_input_disconnect`, `ps5_press`, `ps5_hold`, `ps5_release`, `ps5_stick`, `ps5_trigger`, `ps5_touch`, `ps5_motion`, `ps5_play_macro`.

---

### 5. `ps5-fs-mcp` — Acesso Seguro ao Sistema de Arquivos do PS5
- **Repositório:** https://github.com/renan-marcel/ps5-fs-mcp (`v0.1.0`)
- **Endpoint no PS5:** `http://IP_DO_PS5:9097/mcp` · **Web File Browser:** `http://IP_DO_PS5:9097/`
- **O que faz:** Permite que agentes naveguem, leiam, gravem atomicamente (`tmp + fsync + rename`), calculem SHA-256 (Rust `no_std` puro) e pesquisem arquivos no SSD do PS5 sem depender de FTP manual. Impõe guardrails estritos: apenas 4 raízes lógicas (`data`, `temp`, `homebrew`, `downloads`), bloqueio total contra *path traversal* (`..`) e arquivos `pin.txt`, e confirmação explícita (`confirm=true`) para exclusões.
- **Principais Tools MCP:** `ps5_fs_status`, `ps5_fs_list`, `ps5_fs_stat`, `ps5_fs_read`, `ps5_fs_write`, `ps5_fs_search`, `ps5_fs_delete`.

---

### 6. `ps5-crash-mcp` — Simbolizador DWARF no Host (`ps5-crashd` Deprecated)
- **Repositório:** https://github.com/renan-marcel/ps5-crash-mcp (`v0.2.0`)
- **Endpoint no PC:** `http://127.0.0.1:8798/mcp` (ou CLI)
- **O que faz:** A partir da `v0.2.0`, toda a coleta de crashes e leitura de `/dev/klog` no console foi unificada no **`ps5-log-mcp v0.2.0`** (`:9100`, dono único de `/dev/klog` para evitar `EBUSY`). O `ps5-crash-mcp` foca no **`ps5-crash-symbolizer`** (companion puro em Rust no PC que converte endereços live `live_addr - load_base` dos relatórios do `:9100` em função, arquivo e linha exata usando ELFs locais com DWARF via `llvm-symbolizer`/`addr2line`). O binário legado `ps5-crashd.elf` permanece como *deprecated* e encerra limpo com toast na TV se detectar `:9100` ativo ou `EBUSY`.
- **Principais Tools MCP (Host):** `ps5_crash_symbolize`, `ps5_crash_parse_text`.

---

### 7. `ps5-visual-diff-mcp` — Motor de Regressão Visual e Golden Frames
- **Repositório:** https://github.com/renan-marcel/ps5-visual-diff-mcp (`v0.1.0`)
- **Endpoint no PC:** `http://127.0.0.1:8797/mcp` · **Web Dashboard:** `http://127.0.0.1:8797/` *(também suporta `--transport stdio`)*
- **O que faz:** Binário único 100% em Rust (Windows/Linux, zero Python/OpenCV) para validar qualidade gráfica, shaders e renderizadores Vulkan/RADV. Calcula **PSNR**, **SSIM `8x8` em luminância**, porcentagem de pixels alterados e *bounding box* exata da divergência (`changed_bbox`), aceita máscaras `ignore_rects` para ignorar relógios/contadores de FPS, detecta *flicker* e *black frames* em bursts e devolve um **heatmap PNG direto como MCP `ImageContent`** para a IA enxergar exatamente onde ocorreu a regressão.
- **Principais Tools MCP:** `ps5_visual_compare`, `ps5_visual_save_golden`, `ps5_visual_check_golden`, `ps5_visual_list_goldens`, `ps5_visual_check_burst`, `ps5_visual_region_stats`.

---

### 8. `ps5-perf-mcp` — Telemetria de Memória, Temperatura e Processos
- **Repositório:** https://github.com/renan-marcel/ps5-perf-mcp (`v0.1.0`)
- **Endpoint no PS5:** `http://IP_DO_PS5:9099/mcp` · **Web Dashboard:** `http://IP_DO_PS5:9099/`
- **O que faz:** Daemon Rust `no_std` rodando no PS5 que coleta métricas em tempo real de RAM direta e flexível (`ps5_memory_info_query`), temperatura de CPU/SoC, contagem e ranking dos top processos por consumo RSS (`sysctl KERN_PROC_PROC`), mantendo um *ring buffer* de 64 amostras e permitindo gravar uma *baseline* para detectar automaticamente **vazamentos de memória (*memory leaks*)** entre cenas ou execuções.
- **Principais Tools MCP:** `ps5_perf_snapshot`, `ps5_perf_processes`, `ps5_perf_baseline_set`, `ps5_perf_baseline_diff`, `ps5_perf_history`.

---

### 9. `ps5-log-mcp` — Dono Único de `/dev/klog` + Detector de Crashes em Tempo Real
- **Repositório:** https://github.com/renan-marcel/ps5-log-mcp (`v0.2.0`)
- **Endpoint no PS5:** `http://IP_DO_PS5:9100/mcp` · **Web UI (Logs + Crashes):** `http://IP_DO_PS5:9100/`
- **O que faz:** Único leitor de `/dev/klog` no PS5 (eliminando conflitos `EBUSY`). Drena cada linha em `O_NONBLOCK` e faz *fan-out* simultâneo para o **`LogRing`** (256 linhas em BSS) e para o **`CrashDetector`** (máquina de estados com anel próprio de 32 linhas pré-crash + 32 pós-crash e FIFO de 16 relatórios em BSS, sem perder eventos mesmo quando o `LogRing` dá volta milhares de vezes). Zero heap e zero escrita em SSD por padrão (`--persist-crashes <dir>` opcional). Inclui aba **Crashes** na Web UI e expõe todas as **10 tools** (`5 ps5_log_*` + `5 ps5_crash_*`).
- **Principais Tools MCP:** `ps5_log_status`, `ps5_log_tail`, `ps5_log_search`, `ps5_log_mark`, `ps5_log_clear`, `ps5_crash_status`, `ps5_crash_list_reports`, `ps5_crash_read_report`, `ps5_crash_klog_tail`, `ps5_crash_extract_addresses`.

---

### 10. `ps5-pkg-mcp` — Validação de Manifesto, Empacotamento e Deploy Homebrew
- **Repositório:** https://github.com/renan-marcel/ps5-pkg-mcp (`v0.1.0`)
- **Endpoint no PC:** `http://127.0.0.1:8799/mcp` · **Web UI:** `http://127.0.0.1:8799/` *(também suporta `--transport stdio`)*
- **O que faz:** Binário único 100% em Rust para automatizar a esteira de build e empacotamento de homebrews PS5. Valida e gera `sce_sys/param.json` (`titleId`, `contentId`, `localizedParameters`), audita o binário `eboot.bin` (ELF64 `x86_64`) e as dimensões reais de `icon0.png`/`pic0.png`/`pic1.png`, empacota em layout canônico gerando `MANIFEST.sha256` determinístico, compara dois builds por SHA-256 e faz upload recursivo direto para o PS5 via cliente FTP passivo puro em Rust (`ftpsrv.elf`).
- **Principais Tools MCP:** `ps5_pkg_validate_manifest`, `ps5_pkg_inspect_project`, `ps5_pkg_init_manifest`, `ps5_pkg_stage_package`, `ps5_pkg_compare_builds`, `ps5_pkg_deploy_ftp`.

---

## Garantias Compartilhadas da Suíte

- **Segurança padronizada:** PIN aleatório de 6 dígitos salvo com permissão `0600` + lockout automático de 30s após 5 tentativas inválidas (`HTTP 429`).
- **Teardown determinístico:** todos os recursos nativos do PS5 (`ResourceArbitrator 180/182`, `/dev/hid` virtual pad, sockets) são sempre liberados em desconexão, erro ou `SIGTERM`.
- **Zero instalação no PC para 6 daemons nativos:** basta subir o `.elf` no console e apontar o cliente MCP para `http://IP_DO_PS5:<porta>/mcp`.
- **CI reprodutível e verificado:** todas as releases publicam binários compilados via Docker/GitHub Actions com `SHA256SUMS` e validação E2E contra o SDK oficial do MCP.

---

## Módulos Adicionais — Fases 4 e 5 (Disponíveis `v0.1.0`)

| # | Projeto | Fase | Onde roda | Resumo |
| :-: | :--- | :---: | :---: | :--- |
| 11 | **`ps5-qa-mcp`** | Fase 4 | PC (`:8800`) | Orquestrador declarativo de testes E2E em hardware real (relatórios HTML/JUnit) |
| 12 | **`ps5-trace-mcp`** | Fase 4 | PS5 + PC (`:8801`) | Profiler de frame-time (FPS, p50/p95/p99, stutters) e spans CPU/GPU com export Perfetto |
| 13 | **`ps5-shader-mcp`** | Fase 4 | PC (`:8802`) | Compilação GLSL/HLSL/WGSL → SPIR-V, `spirv-val`, reflexão e hot-reload Vulkan/RADV |
| 14 | **`ps5-audio-mcp`** | Fase 4 | PS5 (`:9101`) + PC | Captura PCM (recurso `182`), análise RMS/clipping, espectrogramas PNG e microfone DualSense |
| 15 | **`ps5-elf-mcp`** | Fase 5 | PC (`:8804`) | Auditoria estática ELF/SELF/PRX, tradução de NIDs, orçamento `.bss` e diff de builds |
| 16 | **`ps5-title-mcp`** | Fase 5 | PS5 (`:9102`) | Gestão on-console de títulos nativos (`PPSAxxxxx`), USB (`/mnt/usb0`) e `ShadowMountPlus` |
| 17 | **`ps5-save-mcp`** | Fase 5 | PS5 (`:9103`) | Snapshots, diff e rollback determinístico de savegames, configs e caches de teste |
| 18 | **`ps5-sysprobe-mcp`** | Fase 5 | PS5 (`:9104`) | Probe de capacidades (`PS5_PayloadSDK`), saída HDR/VRR/120Hz e módulos `.sprx` multi-FW |
| 19 | **`ps5-net-mcp`** | Fase 5 | PS5 (`:9106`) + PC (`:8805` / Proxy `:8808`) | Monitor de rede híbrido estilo Wireshark: interfaces calibradas, NetCtl, rotas/ARP, Proxy HTTP/HTTPS SNI e dissector `.pcap`/`.pcapng` |

Detalhes completos no [ROADMAP.md](ROADMAP.md) e no portal interativo em https://renan-marcel.github.io/ps5-mcp-suite/#catalogo.
