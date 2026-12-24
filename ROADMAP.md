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

## Fase 2 — Observabilidade, Arquivos e Regressão Visual (Próxima)

5. **`ps5-fs-mcp`** *(Prioridade Alta)*
   - Listagem, leitura segura, upload atômico, checksums e busca em diretórios de dados (`/data`, `/user/temp`, pastas de saves e logs de homebrew).
   - Permite que a IA edite configs/shaders, envie assets incrementais e leia logs gerados pelo próprio título sem FTP manual.
6. **`ps5-crash-mcp`** *(Prioridade Alta)*
   - Coleta automática de relatórios de crash, endereços de falha e backtraces, integrando simbolização local com os `.elf`/`.dbg` compilados na máquina do desenvolvedor (`llvm-symbolizer`).
   - Fecha o ciclo *"rodou -> crashou -> IA identifica arquivo e linha exatos -> corrige -> recompila"*.
7. **`ps5-visual-diff-mcp`** *(Prioridade Média)*
   - Comparação de frames contra *golden images* (SSIM, PSNR, diff de pixels com máscara de região/HUD e mapa de calor).
   - Ideal para validar regressões em renderizadores Vulkan/RADV, shaders e interfaces.

---

## Fase 3 — Performance, Logs em Tempo Real e Empacotamento

8. **`ps5-perf-mcp`**
   - Coleta leve de métricas via `PS5_PayloadSDK` (`ps5_memory_info_query`: RAM direta/flexível, picos de alocação), contadores de frame time, temperatura e estatísticas de GPU/present.
9. **`ps5-log-mcp`**
   - Captura em tempo real de `stdout`/`stderr`, klog e canais de debug com ring-buffer e filtragem por PID/título para diagnóstico imediato pelo agente.
10. **`ps5-pkg-mcp`**
    - Validação de estrutura de homebrew, geração/conferência de `param.json`, empacotamento e instalação direta no console em um único comando MCP.

---

## Evoluções Transversais da Suíte

- **Adoção crescente de Rust (`renan-marcel/PS5_PayloadSDK`)**: payloads `no_std` seguros em memória e servidores MCP em binário nativo único (sem precisar gerenciar virtualenv Python em clientes finais).
- **Orquestração multi-console**: perfil unificado de alvos (`PS5_TARGETS_FILE`) compartilhável entre todos os MCPs da suíte para testar matrizes de firmware (ex.: FW 4.03 + 10.20 + 13.60 em paralelo).
- **Cenários E2E declarativos**: combinar `ps5launcher` + `ps5-input-mcp` + `ps5-screen-mcp` + `ps5-visual-diff-mcp` para suítes de testes automatizados de jogos e homebrews.
