# Agentes

## Regras

As regras universais (idioma, commits, comentários, testes e skills) estão no `AGENTS.md` global do opencode (`~/.config/opencode/AGENTS.md`). Este arquivo guarda só o que é específico do jbl-quantum-control-linux.

- Converse em pt-BR; código, identificadores, arquivos e commits em inglês.
- Strings de UI passam pelo `i18n` (`pt-BR` padrão, `en-US` selecionável). Nunca hardcode texto visível em componente.
- Sem commits, branches remotas, push ou PR sem pedido explícito.

## Stack e UI

- Electron + electron-vite (`main` / `preload` / `renderer`), React 19, TypeScript strict, Tailwind CSS v4, shadcn/Radix, `cva`, `cn`, Lucide, Sonner.
- Componentes React seguem a skill global `react-component`: `export function` inline, helpers abaixo, `ComponentProps`, `data-slot`, `cn`, sem `forwardRef`/`React.FC`/`any`, foco visível, `aria-label` em botões de ícone.
- Cores somente pelos tokens do tema em `src/renderer/src/index.css` (paleta grafite + violeta de destaque, inspirada na UI do QuantumEngine).
- IPC sempre tipado no preload (`window.api`) e validado com `zod` no main.

## Arquitetura

- `src/main/hardware/protocol.ts`: report IDs, parsers e encoders do protocolo HID. Toda leitura valida o primeiro byte e o tamanho exato (o dongle responde com fallback quando o report não existe).
- `src/main/hardware/transport.ts`: descoberta via `node-hid` (`hid.devices()`) e transporte `hidraw` sem detach de driver.
- `src/main/hardware/service.ts`: dono único do dispositivo; polling de 1 s, estado imutável (`DeviceSnapshot`) e fila para escritas.
- `src/main/audio/filter-config.ts`: configuração do filtro-chain do PipeWire (24 biquads `bq_raw`, alvo smart no card/perfil do headset) e props enviadas via `pw-cli set-param`.
- `src/main/audio/equalizer.ts`: dono do processo `pipewire -c`, atualização ao vivo de perfil/correção e recuperação de erro; não toca no sink padrão.
- `src/main/settings.ts`: `settings.json` em `userData` (locale + última iluminação aplicada + EQ).
- `src/shared/eq.ts`: perfis de EQ, tuning JBL 610, matemática dos biquads e montagem da cadeia com headroom.
- `src/main/tray.ts`: ícone SNI/AppIndicator e menu (status, luzes, presets, sidetone, abrir, sair).
- `src/shared/`: tipos, registry de modelos (`models.ts`) e presets RGB (`presets.ts`), usados por main e renderer.
- `src/renderer/src/`: `app.tsx` (layout em duas colunas), componentes de painel e `lib/i18n.tsx`.

## Protocolo e segurança (Quantum 610, `0ecb:205c`)

- Bateria `0x49` (0–100), mute `0x67` (`00` = mudo), link `0x68`, dial `0x62` (0 = jogo, 16 = chat), luzes `0x4A`/`0x4B`, sidetone `0x5C`/`0x5D` (0–3), serial `0x61`, firmware `0x51`.
- Iluminação: `0x4C [zone, speedByte, count]` + `0x4D [zone, index, R, G, B, effect, segment]`. `speedByte = 125 - speed` (25–100, maior = mais rápido). O upload é feito com as luzes apagadas (off → animação → frames → animação → on).
- Só efeitos seguros no logo: `solid`, `breathing`, `wave`, `glitch`. Nunca expor `spin_cw`, `spin_ccw`, `rise`, comandos de firmware (0x53–0x59) ou reset de fábrica (0x60).
- Outros modelos ficam no registry com `verified: false` e `features: null` até validação em hardware real; não abrir/controlar modelo não verificado.

## Testes

- `pnpm test` roda vitest (`tests/`), sem rede, sem hardware real e sem relógio real.
- `pnpm check:ci` roda Biome + typecheck; antes de entregar rode também `pnpm test` e `pnpm build`.
- Toda correção de bug vem com teste de regressão; parsers/encoders e o `HeadsetService` usam transporte falso. EQ é testado com matemática pura e fixtures de `pw-dump`.
