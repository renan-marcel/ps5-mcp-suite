# Conflitos, Decisões Arquiteturais e Evidências — PS5 MCP Suite

Este documento registra as decisões implementadas para os 6 itens levantados na validação inicial dos daemons Rust `#![no_std]` (`ef5dab4`), separando explicitamente **evidências verificadas no host/CI** das **validações pendentes em hardware real**.

| Item | Decisão | Estado no código / CI | Validação em hardware PS5 |
| :-: | :--- | :--- | :--- |
| **1** | **1A** — Bibliotecas sob demanda via `rtld_sprx` do SDK + `UserService` | Implementado (`ps5-sysprobe-mcp v0.1.1`, `ps5-audio-mcp v0.1.1`) | Pendente (console offline no momento da entrega; documentar estágio/código nativo em `elfldr` e título) |
| **2** | **2A** — `ps5-shotd` dono único de AVCap2 (`180` / `182`) | Documentado e refletido em `ps5-audio-mcp v0.1.1` e `CONFLICTS.md` | Pendente (teste ao vivo 1080p/4K com/sem áudio + consulta paralela a `ps5-audiod`) |
| **3** | **3A** — Streaming 2-passadas no core + paginação determinística | Implementado e validado (`ps5-mcp-core v0.2.0`, `ps5-title-mcp v0.1.1`, `ps5-perf-mcp v0.1.2`, `ps5-save-mcp v0.1.1`, `ps5-sysprobe-mcp v0.1.1`) | Pendente (validação no console com >20 títulos) |
| **4** | **4A** — `on_start`/`firmware_str` + `soc_temp_c` anulável (`null`) | Implementado e validado (`ps5-mcp-core v0.2.0` + 5 daemons) | Pendente (chamar MCP antes de `GET /api/status` e comparar os 3 resultados) |
| **5** | **5A** — Regra compartilhada `st_dev` em `/mnt/usb0..3` | Implementado e validado no host (`ps5-sysprobe-mcp v0.1.1`, `ps5-title-mcp v0.1.1`) | Pendente (4 portas sem/com pendrive vazio, com arquivos e após remoção) |
| **6** | **6B** — PIN independente por daemon + helper `provision_pins.py` | Implementado e testado (`scripts/provision_pins.py`, `tests/test_provision_pins.py`) | N/A (helper suporta `--dry-run` e `--ftp-host` sem imprimir segredos) |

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
  - **Limitação conhecida em contexto `elfldr`:** conforme `samples/microphone_stream/README.md` do SDK, payloads ELF sem identidade de título podem receber `0x809b0081` em `sceAudioInOpen` mesmo com usuário válido; o daemon preserva esse código nativo e mantém todas as demais tools saudáveis.

---

## 2. Gestão da sessão `libSceAvcap2` entre `ps5-screen-mcp` e `ps5-audio-mcp` — **Decisão: 2A**

### Correção factual e arquitetura adotada (2A)
- No `ps5-screen-mcp` (`src/avcap_config.c` + `src/capture_backend.c`), o `ResourceArbitrator` seleciona o ID de recurso **pela resolução da sessão**, e a faixa de áudio do jogo é aberta **associada ao mesmo ID da sessão** (não é um recurso 182 separado para áudio em 1080p):

| Resolução | Recurso da sessão AVCap2 | Áudio do jogo |
| :--- | :---: | :--- |
| `720p` e `1080p` | `180` | Associado à sessão `180` |
| `1440p` e `4K` | `182` | Associado à sessão `182` |

- O risco real de contenção surge se um segundo daemon tentar registrar, solicitar ou revogar uma sessão `libSceAvcap2` simultaneamente.

### Regra de arquitetura (2A — válida para a sessão inteira)
- **`ps5-shotd` (`ps5-screen-mcp`) é o único dono de `libSceAvcap2`** na suíte (registro, solicitação, revogação e liberação do recurso `180` ou `182`, em qualquer resolução, com ou sem faixa de áudio).
- **`ps5-audiod` (`ps5-audio-mcp`)** permanece voltado exclusivamente a **entrada de microfone (`libSceAudioIn` + `libSceUserService`)** e diagnóstico de símbolos/estado — sem abrir ou disputar sessões `libSceAvcap2`.
- **Análise da saída de áudio do jogo no host (`ps5-audio-mcp :8803/mcp`):** reutiliza PCM/WAV extraído do fluxo ou gravação existente do `ps5-screen-mcp`. Um modo `audio_only` independente fica explicitamente adiado até validação de necessidade real.

---

## 3. Resposta MCP streaming e paginação de títulos — **Decisão: 3A**

### Implementação adotada (3A)
- **`ps5-mcp-core v0.2.0` (`f32d72c`):**
  - `StackBuf` agora sinaliza `overflowed` e retorna `Err(fmt::Error)` sem copiar prefixo parcial nem quebrar UTF-8 multibyte.
  - `write_json_escaped` propaga `fmt::Result`, preserva sequências UTF-8 multibyte (`Ação 🎮`) intactas e compartilha a mesma regra de cálculo exato `json_escaped_len`.
  - `send_streaming_tool_text_fn` / `send_streaming_tool_text` executam duas passadas zero-heap sobre dados imutáveis (contando bytes escapados + escrevendo em blocos de 512 bytes com `Content-Length` exato e abort imediato em erro de socket); `send_tool_text` delega ao mesmo caminho (eliminando o limite anterior de 2.048 bytes).
- **Consumidores migrados para `ps5-mcp-core v0.2.0`:**
  - `ps5-perf-mcp v0.1.2` (`938d0e3`): cópia local de streaming removida; `ps5_perf_processes` e `ps5_perf_history` usam streaming do core.
  - `ps5-title-mcp v0.1.1` (`5859b83`): `ps5_title_scan_page` usa janela limitada em stack (`O(limit)`, zero heap, sem limite de 16/24 itens), detecta truncamento de `snprintf` em `path[256]` e `name[128]`, ordena deterministicamente por raiz + nome UTF-8, expõe `offset >= 0` e `limit` (`1..32`, padrão `12`), valida parâmetros estritamente e retorna `ok`, `titles`, `count`, `has_more` e `next_offset` (`null` na última página) via lookahead `limit + 1`.
  - `ps5-save-mcp v0.1.1` (`97596e7`) e `ps5-sysprobe-mcp v0.1.1` (`f9d7cd8`): todas as tools usam streaming do core sem buffers intermediários limitados.

---

## 4. Firmware na inicialização e sensores anuláveis — **Decisão: 4A**

### Implementação adotada (4A)
- `ps5-mcp-runtime v0.2.0`: adiciona `Ps5McpApp::on_start(&mut self, fw: &str)` e `firmware_str(&self)` + `RuntimeFirmware`, chamados uma única vez em `run_daemon` antes do primeiro `on_tick` e antes de aceitar conexões HTTP/MCP (sem variável global mutável nem segundo leitor).
- `c_shim/ps5_mcp_shim.c`: consulta `kernel_get_fw_version()` como fonte primária (fallback `kern.sdk_version` se `0`), remove o fallback que misturava `kern.osrelease` no campo de firmware e retorna `"unavailable"` quando indisponível, com `snprintf` protegido por clamp.
- `ps5-sysprobe-mcp v0.1.1` e `ps5-perf-mcp v0.1.2`: representam sentinelas negativos de temperatura (`soc_temp_c` / `cpu_temp_c` < 0) como `null` em JSON, preservando leituras válidas (`>= 0`) e corrigindo o tratamento `typeof v === 'number'` na Web UI do Perf.

---

## 5. Detecção compartilhada de montagem USB (`/mnt/usb0..3`) — **Decisão: 5A**

### Implementação adotada (5A)
- Regra idêntica aplicada apenas aos quatro caminhos `/mnt/usb0..3` em `ps5-sysprobe-mcp v0.1.1` (agora incluindo `usb2` e `usb3`) e `ps5-title-mcp v0.1.1`, preservando os volumes internos (`/data`, `/user`, `/system_ex`):
  1. Compara `st_dev` de `/mnt` e `/mnt/usbX` via `stat()`. Igualdade de `st_dev` reporta `mounted: false, status: "unmounted"` (eliminando falsos positivos de 2 MiB sem heurística de tamanho).
  2. Falha em `stat()` reporta `mounted: false, status: "stat_error", error_errno` e bloqueia staging.
  3. Diferença de `st_dev` confirma montagem; falha apenas em `statvfs()` reporta `mounted: true, status: "capacity_error", error_errno`.
  4. `ps5_title_stage_from_usb` revalida `st_dev` antes do staging e antes/depois de cada arquivo copiado atomicamente (`.tmp` + `fsync` + `rename`), tratando desconexão, troca de volume ou diretório vazio como erro.

---

## 6. PIN por daemon — **Decisão: 6B (nesta versão)**

### Decisão adotada (6B)
- Cada daemon mantém seu próprio `/data/<daemon>/pin.txt` independente com permissões restritas (`0600`) e o bloqueio de leitura/escrita em `pin.txt` no `ps5-fs-mcp` permanece intacto.
- O helper `scripts/provision_pins.py` provisiona PINs aleatórios independentes por daemon:
  - Simula as alterações em modo `--dry-run` antes de gravar (`--apply`).
  - Preserva arquivos `pin.txt` válidos existentes por padrão (exige `--rotate` explícito para rotacionar).
  - Falha sem sobrescrever automaticamente quando encontra arquivo inválido, ilegível ou com permissões permissivas (`group`/`other`).
  - Nunca imprime, loga ou aceita segredos via linha de comando ou relatórios JSON.

### Por que o PIN global foi adiado
- Um PIN global faria vários processos compartilharem uma credencial com contadores locais independentes de tentativas (`AuthGuard` por processo em `ps5-mcp-runtime`), pode exibir o valor na TV via toast e não abrangeria automaticamente daemons fora do runtime compartilhado (como o `ps5-screen-mcp`, que possui lógica própria de PIN).
- Se o compartilhamento opcional for aprovado em uma etapa futura, ele exigirá ativação explícita, precedência estrita (PIN local válido -> global somente se local ausente -> geração local se ambos ausentes, sem copiar o global para a pasta local, erro sem substituição automática para arquivo inválido/permissões indevidas), além de rotação coordenada, limitação de tentativas compartilhada e ocultação do PIN na TV.
