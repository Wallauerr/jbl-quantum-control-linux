# Quantum Control

App desktop em Electron para controlar o **JBL Quantum 610 Wireless** no Linux, com visual minimalista em grafite e suporte a pt-BR/en-US. O protocolo HID foi mapeado a partir do próprio dispositivo; o app fala direto com o dongle via `hidraw`, sem Wine, sem Windows e sem detach de driver.

## Recursos (v0.1 — Quantum 610)

- Bateria, estado do link, microfone (mudo/ativo) e posição do dial jogo/chat em tempo real.
- **Sidetone** em quatro níveis (Desligado/Baixo/Médio/Alto).
- **Luzes**: liga/desliga, presets (`Fábrica`, `Dystopia`, `Sniper`, `Spectrum`, `Glitch`) e editor personalizado (efeito, cores, velocidade e brilho no efeito fixo).
- O app lembra a última iluminação aplicada por ele (o headset não informa a configuração atual de RGB).
- **Dispositivo**: modelo, família, suporte, serial, firmware e ID USB.
- Ícone na bandeja do sistema (SNI/AppIndicator) com status, luzes, presets, sidetone, abrir janela e sair; fechar a janela minimiza para a bandeja.
- Idioma pt-BR ou en-US, salvo nas configurações.

## Stack

Electron 44, electron-vite, React 19, TypeScript strict, Tailwind CSS v4, shadcn/Radix, Lucide, Sonner, Zod, `node-hid`, Vitest, Biome e electron-builder.

## Requisitos e permissões

- Linux com `hidraw`, Node 24+ e pnpm.
- Acesso ao `/dev/hidraw` do dongle. Copie a regra udev e recarregue:

```bash
sudo cp resources/99-jbl-quantum.rules /etc/udev/rules.d/99-jbl-quantum.rules
sudo udevadm control --reload-rules
sudo udevadm trigger --action=change
```

Se necessário, desconecte e reconecte o dongle. Sem a regra o app mostra "Sem acesso" e orienta a corrigir.

## Desenvolvimento

```bash
pnpm install
pnpm approve-builds --all   # necessário uma vez no pnpm 12 para esbuild/node-hid
pnpm dev                    # Electron + Vite em modo desenvolvimento
pnpm test                   # Vitest (protocolo, presets, settings, serviço)
pnpm check:ci               # Biome + typecheck
pnpm build                  # build de produção em out/
pnpm start                  # preview do build
pnpm dist:linux             # AppImage em release/
```

O build de produção usa `out/main/index.js` e `out/preload/index.js`; o renderer é carregado de `out/renderer/index.html`.

## Estrutura

```
src/
  main/
    hardware/
      protocol.ts    report IDs, parsers e encoders HID (validação de ID e tamanho)
      transport.ts   descoberta node-hid + transporte hidraw
      service.ts     dono único do dispositivo, polling e fila de escritas
    settings.ts      settings.json em userData (locale + última iluminação)
    tray.ts          ícone e menu da bandeja
    ipc.ts           handlers IPC validados com zod
    index.ts         janela frameless, tray, single instance, ciclo de vida
  preload/           API tipada exposta como window.api
  shared/            tipos, registry de modelos e presets RGB
  renderer/
    index.html
    src/
      app.tsx        layout em duas colunas, abas e estado
      components/    painéis, figura do headset, título e primitivas ui/
      lib/           i18n, utils, erros, hook de janela maximizada
      index.css      tokens do tema e animações
tests/               suítes Vitest sem hardware real
resources/           ícones e regra udev
```

## Protocolo e segurança

- Toda resposta é validada pelo report ID e tamanho exato: report inexistente no dongle do 610 retorna o último report implementado (ex.: `0x45` devolve o serial `0x61`).
- Apenas efeitos seguros no logo (`solid`, `breathing`, `wave`, `glitch`); efeitos que travam o firmware (`spin`) e comandos de firmware/reset não são expostos.
- O `node-hid` abre somente a interface HID; o áudio (`snd-usb-audio`) e o `usbhid` continuam intactos.
- A velocidade da animação é enviada como período (`125 - velocidade`), então valores maiores na UI rodam mais rápido.

Projeto não oficial, sem vínculo com a JBL ou Harman. "JBL" e "Quantum" são marcas de seus respectivos donos.
