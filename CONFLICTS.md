# Conflitos, Decisões Arquiteturais e Evidências — PS5 MCP Suite

Este documento registra as decisões implementadas para os 6 itens levantados na validação inicial dos daemons Rust `#![no_std]` (`ef5dab4`), separando explicitamente **evidências verificadas no host/CI** das **evidências verificadas em hardware real (PS5 FW `13.60`)**.

| Item | Decisão | Estado no código / CI | Validação em hardware PS5 (`FW13.60`) |
| :-: | :--- | :--- | :--- |
| **1** | **1A** — Bibliotecas sob demanda via `rtld_sprx` do SDK + `UserService` | ✅ `ps5-sysprobe-mcp v0.1.1`, `ps5-audio-mcp v0.1.1` | ✅ `VideoOut` 4K60 OK sob demanda (`3840x2160@60Hz`, 2 chamadas); `AudioIn` em `elfldr_daemon` selecionou usuário via `UserService` e retornou `0x809b0081` em `audio_in_open` (limitação esperada sem identidade de título; pendente teste em título homebrew e mute ao vivo) |
| **2** | **2A** — `ps5-shotd` dono único de AVCap2 (`180` / `182`) | ✅ `ps5-audio-mcp v0.1.1`, `CONFLICTS.md` | ✅ `1080p` (recurso `180`) com e sem áudio OK + `ps5_audio_status` concorrente OK + parada/nova captura OK; `4K` (recurso `182`, H.264 e HEVC) retornou `0x81950008` com `ra_list=[100,190]` sem travar e com recaptura posterior OK |
| **3** | **3A** — Streaming 2-passadas no core + paginação determinística | ✅ `ps5-mcp-core v0.2.0`, `ps5-title-mcp v0.1.1`, `ps5-perf-mcp v0.1.2`, `ps5-save-mcp v0.1.1`, `ps5-sysprobe-mcp v0.1.1` | ✅ **36 títulos reais** concatenados em `12 + 12 + 12` sem perdas/duplicações (`Content-Length` exato), `offset=9999` vazio, args inválidos rejeitados e `ps5_perf_processes(limit=32)` completo |
| **4** | **4A** — `on_start`/`firmware_str` + `soc_temp_c` anulável (`null`) | ✅ `ps5-mcp-core v0.2.0` + 5 daemons | ✅ `sysprobe`, `perf` e `audio` retornaram `FW13.60` idêntico **antes**, durante e depois de `GET /api/status`; `os_release="0.0-prototype"` separado; `cpu_temp_c=46`, `soc_temp_c=null` |
| **5** | **5A** — Regra compartilhada `st_dev` em `/mnt/usb0..3` | ✅ `ps5-sysprobe-mcp v0.1.1`, `ps5-title-mcp v0.1.1` | ✅ `/mnt/usb0` com pendrive = `mounted: true` (`123.8 GB`, 15 entradas); após remoção física, **todas as 4 portas (`/mnt/usb0..3`)** = `mounted: false, status: "unmounted"` (zero falso positivo de 2 MiB) e staging de `/mnt/usb0` bloqueado |
| **6** | **6B** — PIN independente por daemon + helper `provision_pins.py` | ✅ `scripts/provision_pins.py`, `tests/test_provision_pins.py` (3/3) | ✅ Bloqueio de `pin.txt` no `ps5-fs-mcp` preservado; helper testado com `--dry-run` e zero vazamento de segredos |

---

## 1. Bibliotecas sob demanda (`ps5-sysprobed` e `ps5-audiod`) — **Decisão: 1A**

### Implementação adotada (1A)
- Utiliza diretamente o carregador `.sprx` do `PS5_PayloadSDK` pinado (`crt/rtld_sprx.c`, que já conhece `libSceAudioIn.sprx -> 0x80000002`, `libSceVideoOut.sprx -> 0x80000022` e `libSceUserService.sprx -> 0x80000011`, verifica `kernel_dynlib_handle` antes de carregar e só descarrega em `dlclose()` quando `unload_on_close == 1`).
- **Inspeção sem efeitos colaterais:** `ps5_sys_loaded_modules`, `ps5_audio_status` e `ps5_audio_output_probe` consultam exclusivamente `kernel_dynlib_handle` / `dlsym(RTLD_DEFAULT, ...)` sem carregar nenhuma `.sprx`.
- **`ps5-sysprobe-mcp` (`ps5_sys_video_mode`):** carrega `libSceVideoOut.sprx` sob demanda apenas na chamada explícita, resolve apenas `sceVideoOutOpen`/`Close`/`GetResolutionStatus` no handle do módulo, fecha/descarrega em todos os caminhos e reporta `stage` (`ok` | `module_load` | `symbol` | `open` | `query`) e `error_code` / `error_code_hex` nativos.
- **`ps5-audio-mcp` (`ps5_audio_mic_probe` / `ps5_audio_mic_capture`):**
  - Substitui o usuário fixo `0xFF` por seleção via `libSceUserService` (`GetInitialUser` -> `GetForegroundUser` -> `GetLoginUserIdList`).
  - Carrega `libSceUserService.sprx` e `libSceAudioIn.sprx` sob demanda com teardown garantido (`sceAudioInClose` -> `dlclose` -> `sceUserServiceTerminate` se inicializado aqui -> `dlclose`).
  - Tenta `48 kHz` e fallback `16 kHz` nas portas `0`, `1`, `5` (alinhado a `platform/src/microphone.c` do SDK), respeita mute (`(silent_state & 5) != 0`), informa `sample_rate` efetivo, diferencia `0` amostras por erro (`ok: false`) de amostras válidas silenciosas (`ok: true, is_silent: true`), zera o buffer PCM com `write_volatile` após extrair métricas e nunca registra áudio pessoal em logs.

### Evidência em Hardware Real (`FW13.60`, contexto `elfldr_daemon`)
- **`ps5-sysprobed` (`v0.1.1`):**
  - Antes de `ps5_sys_video_mode`: `ps5_sys_loaded_modules` (`side_effect_free: true`) reportou `libkernel=true, libSceSysmodule=true`, `libSceVideoOut=false`, `libSceAudioIn=false`, `libSceUserService=false`.
  - Chamada #1 de `ps5_sys_video_mode`: `available=true, stage="ok", loaded_on_demand=true, error_code=0 (0x00000000), width=3840, height=2160, refresh_hz=60, flags=0`.
  - Chamada #2 de `ps5_sys_video_mode`: `available=true, stage="ok", loaded_on_demand=false, width=3840, height=2160, refresh_hz=60` (fechamento e reabertura limpos; no PS5, módulos internos carregados via `sceSysmoduleLoadModuleInternal` permanecem mapeados no processo após o primeiro uso).
- **`ps5-audiod` (`v0.1.1`):**
  - Antes de `ps5_audio_mic_probe`: `ps5_audio_status` (`side_effect_free: true`) reportou `libSceUserService=false, libSceAudioIn=false, libSceAudioOut=false, libSceAvcap2=false`.
  - `ps5_audio_mic_probe` e `ps5_audio_mic_capture(150ms)`: `libSceUserService.sprx` e `libSceAudioIn.sprx` carregaram sob demanda com sucesso; `UserService` selecionou o usuário autenticado; `sceAudioInInit` concluiu sem erro; `sceAudioInOpen` (48 kHz e 16 kHz, tipos `0, 1, 5`) retornou `stage="audio_in_open", native_code=-2137325439, native_code_hex="0x809b0081", samples=0` — confirmando a limitação documentada em `PS5_PayloadSDK/samples/microphone_stream/README.md` para ELFs lançados via `elfldr` sem identidade de título.
  - Após as falhas em `audio_in_open`, `ps5_audio_status` permaneceu 100% operacional (`ok: true`, `libSceAvcap2: false`).
  - **Pendente:** validação em contexto de título homebrew (com identidade de aplicativo) e transição de mute ao vivo.

---

## 2. Gestão da sessão `libSceAvcap2` entre `ps5-screen-mcp` e `ps5-audio-mcp` — **Decisão: 2A**

### Correção factual e arquitetura adotada (2A)
- No `ps5-screen-mcp` (`src/avcap_config.c` + `src/capture_backend.c`), o `ResourceArbitrator` seleciona o ID de recurso **pela resolução da sessão**, e a faixa de áudio do jogo é aberta **associada ao mesmo ID da sessão**:

| Resolução | Recurso da sessão AVCap2 | Áudio do jogo |
| :--- | :---: | :--- |
| `720p` e `1080p` | `180` | Associado à sessão `180` |
| `1440p` e `4K` | `182` | Associado à sessão `182` |

- **`ps5-shotd` (`ps5-screen-mcp`) é o único dono de `libSceAvcap2`** na suíte.
- **`ps5-audiod` (`ps5-audio-mcp`)** permanece voltado exclusivamente a microfone (`libSceAudioIn` + `libSceUserService`) e diagnóstico read-only.
- **Análise da saída de áudio do jogo no host (`ps5-audio-mcp :8803/mcp`):** reutiliza PCM/WAV extraído do fluxo/gravação existente do `ps5-screen-mcp` (`audio_only` adiado).

### Evidência em Hardware Real (`FW13.60`, `ps5-shotd v0.3.0`, `fw_profile=fw_1340_plus`)
- `STREAM 3 1080p h264 0` (recurso **`180`**, só vídeo): `status=0`, `video_frames=10`, `audio_frames=0`; consulta concorrente a `ps5_audio_status` durante o stream = `ok: true`.
- `STREAM 3 1080p h264 1` (recurso **`180`** + áudio do jogo associado ao `180`): `status=0`, `video_frames=10`, `audio_frames=8`; consulta concorrente a `ps5_audio_status` durante o stream = `ok: true`.
- `STREAM 3 4k h264 0/1` e `STREAM 3 4k hevc 0/1` (recurso **`182`**): o `ResourceArbitrator` (com `ra_list=[100, 190]` ativo no console) retornou **`0x81950008`** para o recurso `182`, com teardown imediato e sem travar o daemon.
- Pós-parada / pós-desconexão: `CAPTURE 0 5000` (recurso **`180`**) retornou `status=0, format=4 (H.264), data_len=24625`–`38878` bytes, confirmando liberação limpa.

---

## 3. Resposta MCP streaming e paginação de títulos — **Decisão: 3A**

### Implementação adotada (3A)
- **`ps5-mcp-core v0.2.0` (`f32d72c`):** `StackBuf` propaga `Err(fmt::Error)` sem truncamento parcial; `write_json_escaped` preserva UTF-8 multibyte (`Ação 🎮`) e compartilha `json_escaped_len`; `send_streaming_tool_text_fn` / `send_streaming_tool_text` / `send_tool_text` realizam duas passadas zero-heap com `Content-Length` exato e abort em erro de socket.
- **Consumidores migrados para `v0.2.0`:** `ps5-perf-mcp v0.1.2` (`938d0e3`, cópia local de streaming removida), `ps5-title-mcp v0.1.1` (`5859b83`, `ps5_title_scan_page` com janela `O(limit)`, detecção de truncamento C, paginação `offset >= 0`, `limit 1..32` default `12`, ordenação determinística, `has_more`/`next_offset` via lookahead `limit + 1`), `ps5-save-mcp v0.1.1` (`97596e7`) e `ps5-sysprobe-mcp v0.1.1` (`f9d7cd8`).

### Evidência em Hardware Real (`FW13.60`)
- `ps5_title_list_installed(limit=12)` em `ps5-titled v0.1.1`: 3 páginas (`12 + 12 + 12`), **36 títulos únicos** em ordem estável (`/data/homebrew/PPSA99130` .. `/user/app/WKAL00001`), `has_more=false` e `next_offset=null` na última página, `Content-Length` exato em todas as respostas.
- `offset=9999` retornou `{ok:true, titles:[], count:0, has_more:false, next_offset:null}`; `offset=-1` e `limit=33` retornaram `isError=true`.
- `ps5_perf_processes(limit=32)` retornou 32 de 95 processos via streaming do core com `Content-Length` exato.

---

## 4. Firmware na inicialização e sensores anuláveis — **Decisão: 4A**

### Implementação adotada (4A)
- `ps5-mcp-runtime v0.2.0`: `Ps5McpApp::on_start(&mut self, fw: &str)` + `firmware_str(&self)` + `RuntimeFirmware`, executados uma vez antes do 1º `on_tick` e do `accept()`.
- `c_shim/ps5_mcp_shim.c`: usa `kernel_get_fw_version()` como fonte primária (fallback `kern.sdk_version`), nunca mistura `kern.osrelease`, reporta `"unavailable"` em erro e protege `snprintf` com clamp.
- `ps5-sysprobe-mcp v0.1.1` e `ps5-perf-mcp v0.1.2`: sentinelas negativos de temperatura (`soc_temp_c`/`cpu_temp_c` < 0) convertidos para JSON `null`.

### Evidência em Hardware Real (`FW13.60`)
- Reiniciados via `ps5launcher` e consultados via MCP **antes** de qualquer `GET /api/status`:
  - `ps5-sysprobed`: antes=`"FW13.60"`, `/api/status`=`"FW13.60"`, depois=`"FW13.60"`; `os_release="0.0-prototype"` separado; `cpu_temp_c=46`, `soc_temp_c=null`.
  - `ps5-perfd`: antes=`"FW13.60"`, `/api/status`=`"FW13.60"`, depois=`"FW13.60"`; `cpu_temp_c=46`, `soc_temp_c=null`.
  - `ps5-audiod`: antes=`"FW13.60"`, `/api/status`=`"FW13.60"`, depois=`"FW13.60"`.

---

## 5. Detecção compartilhada de montagem USB (`/mnt/usb0..3`) — **Decisão: 5A**

### Implementação adotada (5A)
- Regra POSIX `st_dev` (`/mnt` vs `/mnt/usb0..3`, sem heurística de tamanho) compartilhada em `ps5-sysprobe-mcp v0.1.1` (incluindo `usb2` e `usb3`) e `ps5-title-mcp v0.1.1`, preservando volumes internos (`/data`, `/user`, `/system_ex`) e revalidando antes/durante o staging em `ps5_title_stage_from_usb`.

### Evidência em Hardware Real (`FW13.60`, com pendrive e após remoção física)
- **Com pendrive inserido em `usb0`** — concordância 100% entre `ps5_sys_storage` e `ps5_title_usb_list`:
  - `/mnt/usb0`: `mounted=true, status="mounted", error_errno=0, total_bytes=123844952064, free_bytes=49634869248` (`top_entries=15` no Title).
  - `/mnt/usb1`, `/mnt/usb2`, `/mnt/usb3`: `mounted=false, status="unmounted", error_errno=0, total_bytes=0, free_bytes=0` (nenhum falso positivo de 2 MiB).
  - `ps5_title_stage_from_usb(dry_run=true)` apontando para `/mnt/usb1/PPSA99516` rejeitado com `isError=true`.
- **Após remoção física do pendrive** — concordância 100% entre `ps5_sys_storage` e `ps5_title_usb_list`:
  - `/mnt/usb0`, `/mnt/usb1`, `/mnt/usb2`, `/mnt/usb3`: todos `mounted=false, status="unmounted", error_errno=0, total_bytes=0, free_bytes=0` (`top_entries=0` no Title), sem nenhum falso positivo de 2 MiB.
  - Volumes internos preservados: `/data`, `/user` e `/system_ex` mantiveram `mounted=true, status="mounted"`.
  - `ps5_title_stage_from_usb(dry_run=true)` apontando para `/mnt/usb0/PPSA99516` imediatamente rejeitado com `isError=true`.

---

## 6. PIN por daemon — **Decisão: 6B (nesta versão)**

### Decisão adotada (6B)
- Cada daemon mantém `/data/<daemon>/pin.txt` independente com permissão restrita (`0600`) e o bloqueio de `pin.txt` no `ps5-fs-mcp` permanece intacto.
- O helper `scripts/provision_pins.py` provisiona PINs aleatórios independentes por daemon com `--dry-run`, preservação padrão de arquivos válidos, falha sem sobrescrita para arquivos malformados/permissões permissivas e zero impressão de segredos em logs/CLI/relatórios (3/3 testes em `tests/test_provision_pins.py`).
- O PIN global permanece adiado até que pré-requisitos de ativação explícita, precedência local->global, rotação coordenada, limitação compartilhada de tentativas e ocultação na TV sejam tratados em etapa própria.
