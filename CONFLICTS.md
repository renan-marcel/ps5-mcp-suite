# Conflitos, Limitações e Pontos de Decisão — PS5 MCP Suite

Este documento registra os **conflitos técnicos e achados reais em hardware** identificados durante a validação ao vivo dos 8 novos MCPs (Fases 4 e 5) no PS5 real, junto com as opções de resolução para decidirmos o melhor caminho na próxima iteração (`v0.1.1` / `ps5-mcp-core v0.2.0`).

---

## 1. Resolução dinâmica de `.sprx` em payloads `elfldr` (`ps5-sysprobed` e `ps5-audiod`)

### O que aconteceu no teste real
- `dlsym(RTLD_DEFAULT, ...)` resolveu normalmente símbolos de `libkernel` (`sceKernelGetDirectMemorySize`, `sceKernelGetCpuTemperature` → `45 °C`), mas retornou `NULL` para:
  - `libSceVideoOut` (`sceVideoOutOpen`)
  - `libSceAudioIn` (`sceAudioInOpen` → `ps5_audio_mic_probe` retornou `mic_unavailable / code: -2`)
  - `libSceAudioOut`, `libSceAvcap2`, `libScePad`, `libSceUserService`, `libSceSysmodule`
- **Causa:** Payloads lançados via `elfldr`/`ps5launcher` não têm essas `.sprx` pré-carregadas no espaço de endereço do processo até que sejam linkadas (`-lSceSysmodule`) ou carregadas explicitamente via `sceSysmoduleLoadModuleInternal` / `sceKernelLoadStartModule`.

### Opções de resolução
- **Opção A (Recomendada):** Linkar `-lSceSysmodule` nos payloads que precisam de módulos de sistema e carregar sob demanda via `sceSysmoduleLoadModuleInternal` + `sceKernelDlsym` (mesmo padrão validado do `ps5-shotd.elf`), com `unload`/teardown garantido após o uso.
- **Opção B:** Carregar via `sceKernelLoadStartModule("/system/common/lib/libSce*.sprx", ...)` sob demanda apenas na chamada da tool.
- **Opção C:** Manter o probe sem carregar módulos extras e delegar captura de áudio de saída exclusivamente ao `ps5-screen-mcp` (ver item 2).

---

## 2. Contenção do recurso `182` (`libSceAvcap2` áudio) entre `ps5-screen-mcp` e `ps5-audio-mcp`

### O conflito
- O `ResourceArbitrator` do PS5 concede acesso exclusivo ao recurso `182` (áudio do `libSceAvcap2`).
- Se `ps5-screen-mcp` estiver gravando vídeo+áudio MP4 e `ps5-audiod` tentar abrir o recurso `182` ao mesmo tempo, um deles receberá revogação/`EBUSY`.

### Opções de resolução
- **Opção A (Recomendada — dono único, igual ao que fizemos com `/dev/klog`):**
  - `ps5-screen-mcp` permanece como **dono único** dos recursos `180`/`182` (e pode ganhar um parâmetro `audio_only=true` / extração de `.wav` no host).
  - `ps5-audiod` foca em **microfone DualSense (`libSceAudioIn`)** e probes de áudio (sem disputar recurso `182`).
  - O host `ps5-audio-mcp` (`:8803/mcp`) analisa tanto WAVs extraídos do `ps5-screen-mcp` quanto PCM do `ps5-audiod` e gera o espectrograma PNG (`ImageContent`).
- **Opção B:** Permitir `ps5-audiod` adquirir o recurso `182` sob demanda em janela curta (`100–2000 ms`) com liberação imediata e retorno de erro claro `RESOURCE_182_BUSY` se `ps5-screen-mcp` estiver gravando.

---

## 3. Truncamento de JSON grande em `ps5-titled.elf` (`ps5_title_list_installed`)

### O que aconteceu no teste real
- No console real, `/data/homebrew` + `/user/app` retornaram mais de 20 títulos, fazendo o texto JSON ultrapassar o buffer interno fixo de `send_tool_text` (`~2 KiB`) do `ps5-mcp-core v0.1.0` e truncar a string no último item.
- `ps5_title_inspect` e `ps5_title_verify_checksums` (SHA-256 puro em Rust `#![no_std]` de um `eboot.bin` de 32,76 MB + `libc.prx` + `param.json` + `icon0.png`) funcionaram 100% sem truncamento.

### Opções de resolução
- **Opção A (Recomendada — combinar streaming + paginação):**
  1. Promover `send_streaming_tool_text` (duas passadas, zero heap, já validado no `ps5-perf-mcp`) para o **`ps5-mcp-core v0.2.0`** e adotá-lo em `ps5-titled`, `ps5-saved`, `ps5-sysprobed` e `ps5-perfd`.
  2. Adicionar paginação `offset` / `limit` (default `12`) em `ps5_title_list_installed`.
- **Opção B:** Apenas adicionar `offset`/`limit` mantendo o buffer fixo atual (mais simples, mas limita respostas longas em outros daemons também).

---

## 4. Campo `fw` vazio antes do primeiro `GET /api/status` e `soc_temp_c = -1`

### O que aconteceu no teste real
- Ao chamar `ps5_sys_info` ou `ps5_audio_status` via MCP *antes* de alguém abrir a página web (`GET /api/status`), o campo `"fw"` veio como `""`, porque `Ps5McpApp::status_json(fw, ...)` só era invocado no endpoint `/api/status`.
- Além disso, `cpu_temp_c` retornou `45 °C` corretamente, mas `soc_temp_c` retornou `-1` (`sceKernelGetSocSensorTemperature` indisponível por esse nome no FW testado).

### Opções de resolução
- **Opção A (Recomendada):** No `ps5-mcp-core v0.2.0`, expor `ps5_mcp_runtime::firmware_str()` (preenchido uma única vez no `run_daemon` via `kernel_get_fw_version()` antes do loop de `accept`) para todos os daemons, e retornar `null` (em vez de `-1`) quando o sensor de temperatura SoC não existir no firmware.
- **Opção B:** Resolver `kernel_get_fw_version()` no C shim de cada payload individualmente.

---

## 5. Detecção de USB montado (`/mnt/usb0..3`) via `statvfs`

### O que aconteceu no teste real
- Mesmo sem pendrive conectado, `statvfs("/mnt/usb0")` retornou sucesso com `total_bytes = 2097152` (2 MiB — o filesystem raiz/ponto de montagem vazio do sistema), marcando erroneamente `mounted: true` em `/mnt/usb0..3`.

### Opções de resolução
- **Opção A (Recomendada):** Comparar `st_dev` de `/mnt/usbX` contra `st_dev` de `/mnt` via `stat()` — somente reportar `mounted: true` quando `st_usb.st_dev != st_mnt.st_dev` (garantia POSIX/FreeBSD padrão de que há realmente um volume montado ali).
- **Opção B:** Filtrar heurísticamente por `total_bytes > 16 MiB` (menos confiável que comparar `st_dev`).

---

## 6. PIN compartilhado em toda a suíte vs. PIN por daemon

### A questão
- Hoje cada daemon on-console lê `/data/<daemon>/pin.txt` (gerando um PIN aleatório de 6 dígitos se o arquivo não existir), e o `ps5-fs-mcp` bloqueia escrita em `pin.txt` por segurança.
- Para usar **o mesmo PIN** em todos os daemons (como fizemos no deploy via FTP), hoje é preciso gravar o mesmo `pin.txt` em cada pasta `/data/ps5-*-mcp/`.

### Opções de resolução
- **Opção A (Recomendada):** No `ps5-mcp-core v0.2.0`, checar primeiro `/data/<daemon>/pin.txt`; se não existir, checar `/data/ps5-mcp-suite/pin.txt` (PIN global opcional da suíte) antes de gerar um PIN aleatório novo. Mantém 100% de retrocompatibilidade e permite gerenciar 1 único PIN no console inteiro!
- **Opção B:** Manter um `pin.txt` separado por daemon e fornecer um script de provisionamento no `ps5-mcp-suite`.

---

## Resumo de Prioridade Sugerida

| # | Item | Impacto | Repositórios afetados |
| :-: | :--- | :---: | :--- |
| 1 | `send_streaming_tool_text` + `firmware_str()` + PIN global fallback | Alto | `ps5-mcp-core v0.2.0` + daemons `no_std` |
| 2 | `st_dev` check em `/mnt/usb0..3` | Médio | `ps5-sysprobe-mcp`, `ps5-title-mcp` |
| 3 | Carregamento sob demanda de `libSceVideoOut` / `libSceAudioIn` (`-lSceSysmodule`) | Alto | `ps5-sysprobe-mcp`, `ps5-audio-mcp` |
| 4 | Definir dono único do recurso `182` (áudio AVCap2) | Arquitetural | `ps5-screen-mcp` vs. `ps5-audio-mcp` |
