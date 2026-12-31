# Quantum Control

App desktop em Electron para controlar o **JBL Quantum 610 Wireless** no Linux, com visual minimalista em grafite e suporte a pt-BR/en-US. O protocolo HID foi mapeado a partir do próprio dispositivo; o app fala direto com o dongle via `hidraw`, sem Wine, sem Windows e sem detach de driver.

## Recursos (Quantum 610)

- Bateria, estado do link, microfone (mudo/ativo) e posição do dial jogo/chat em tempo real.
- **Sidetone** em quatro níveis (Desligado/Baixo/Médio/Alto).
- **EQ** processado no PC via PipeWire: 19 perfis (geral e jogos), ajuste de fábrica do Quantum 610 e perfil personalizado de 10 bandas; liga/desliga sem alterar o headset.
- **Quantum Spatial 7.1** via PipeWire: som espacial no estilo do QuantumENGINE com os controles **Tamanho da sala** (Pequeno/Médio/Grande) e **Diâmetro da cabeça** (15–25 cm). Cria uma saída de 8 canais, renderiza em estéreo no headset e vira a saída padrão enquanto ativo.
- **Luzes**: liga/desliga, presets (`Fábrica`, `Dystopia`, `Sniper`, `Spectrum`, `Glitch`) e editor personalizado (efeito, cores, velocidade e brilho no efeito fixo).
- O app lembra a última iluminação aplicada por ele (o headset não informa a configuração atual de RGB).
- **Dispositivo**: modelo, família, suporte, serial, firmware e ID USB.
- Ícone na bandeja do sistema (SNI/AppIndicator) com status, luzes, presets, sidetone, abrir janela e sair; fechar a janela minimiza para a bandeja.
- Idioma pt-BR ou en-US, salvo nas configurações.

## Stack

Electron 44, electron-vite, React 19, TypeScript strict, Tailwind CSS v4, shadcn/Radix, Lucide, Sonner, Zod, `node-hid`, Vitest, Biome e electron-builder.

## Usar a release (Linux x64)

Os binários da release não precisam de Node nem pnpm. O EQ e o Quantum Spatial usam o PipeWire do sistema (`pipewire`, `pw-cli`, `pw-dump`, `wpctl`).

### 1. Permissão de acesso ao dongle (uma vez)

Crie a regra udev abaixo (o mesmo arquivo também está nos assets da release como `99-jbl-quantum.rules`):

```bash
cat <<'EOF' | sudo tee /etc/udev/rules.d/99-jbl-quantum.rules
KERNEL=="hidraw*", ATTRS{idVendor}=="0ecb", ATTRS{idProduct}=="205c", TAG+="uaccess"
EOF
sudo udevadm control --reload-rules
sudo udevadm trigger --action=change
```

Se necessário, desconecte e reconecte o dongle. Sem a regra o app mostra "Sem acesso" e orienta a corrigir.

### 2. Escolha um pacote

**tar.gz** (recomendado se o seu sistema não tiver `libfuse2`):

```bash
tar -xzf Quantum-Control-0.3.0.tar.gz
./Quantum-Control-0.3.0/quantum-control
```

**AppImage** — requer FUSE 2 (`fuse2` no Arch/Omarchy: `sudo pacman -S fuse2`):

```bash
chmod +x Quantum-Control-0.3.0.AppImage
./Quantum-Control-0.3.0.AppImage
```

Sem FUSE 2, rode com `APPIMAGE_EXTRACT_AND_RUN=1 ./Quantum-Control-0.3.0.AppImage` ou use o `tar.gz`.

### 3. Dados do Quantum Spatial

O Quantum Spatial usa os dados de HRTF/BRIR do próprio QuantumENGINE, que não são distribuídos com o app. Em uma instalação do QuantumENGINE no Windows, copie estes arquivos de `C:\Windows\System32\JBLQuantumENGINE\apo`:

- `HX3DSystem.bin` (sala Média)
- `HX3DSystem_small.bin` (sala Pequena)
- `HX3DSystem_big.bin` (sala Grande)

Coloque os três em `~/.local/share/quantum-control/hx3d` ou selecione outra pasta na aba **Som**. Sem esses arquivos, os demais recursos continuam funcionando normalmente.

### 4. Checksums

Baixe o `SHA256SUMS` junto dos artefatos e valide:

```bash
sha256sum -c SHA256SUMS
```

## Desenvolvimento

Requisitos: Linux com `hidraw`, Node 24+ e pnpm.

```bash
pnpm install
pnpm approve-builds --all   # necessário uma vez no pnpm 12 para esbuild/node-hid
pnpm dev                    # Electron + Vite em modo desenvolvimento
pnpm test                   # Vitest (protocolo, presets, settings, serviço)
pnpm check:ci               # Biome + typecheck
pnpm build                  # build de produção em out/
pnpm start                  # preview do build
pnpm dist:linux             # gera AppImage e tar.gz em release/
```

O build de produção usa `out/main/index.js` e `out/preload/index.js`; o renderer é carregado de `out/renderer/index.html`.

## Estrutura

```
src/
  main/
    audio/
      filter-config.ts    configuração do filtro EQ do PipeWire e alvo do headset
      equalizer.ts        ciclo de vida do filtro e atualização ao vivo dos perfis
      hx3d.ts             parser dos bancos HX3D, VBAP, ITD e filtros binaurais
      spatial-config.ts   configuração do sink 7.1 (16 convolvers e tuning do 610)
      spatial.ts          ciclo de vida do Quantum Spatial e troca da saída padrão
    hardware/
      protocol.ts    report IDs, parsers e encoders HID (validação de ID e tamanho)
      transport.ts   descoberta node-hid + transporte hidraw
      service.ts     dono único do dispositivo, polling e fila de escritas
    settings.ts      settings.json em userData (locale + iluminação + EQ + spatial)
    tray.ts          ícone e menu da bandeja
    ipc.ts           handlers IPC validados com zod
    index.ts         janela frameless, tray, single instance, ciclo de vida
  preload/           API tipada exposta como window.api
  shared/            tipos, registry de modelos, presets RGB, EQ (perfis/biquads) e spatial
  renderer/
    index.html
    src/
      app.tsx        layout em duas colunas, abas e estado
      components/    painéis, figura do headset, curva de EQ, título e primitivas ui/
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

## Áudio (EQ e Quantum Spatial)

- O EQ roda no PipeWire como um filtro `smart` na saída do headset; o sink padrão do sistema não muda. Perfis mudam ao vivo via `pw-cli set-param`, sem reiniciar o filtro.
- O Quantum Spatial lê os bancos HX3D da pasta de dados configurada (sala Pequena, Média ou Grande), calcula a matriz VBAP de cada canal do layout 7.1 do QuantumENGINE e gera 16 filtros binaurais (8 canais × 2 ouvidos) com o HRTF/BRIR do banco escolhido. O diâmetro da cabeça (15–25 cm) entra no modelo de atraso interaural do HX3D; os filtros são recalculados ao mudar sala ou diâmetro.
- O sink de 8 canais (`FL FR FC LFE RL RR SL SR`) aplica 16 convolvers, o passa-altas de 15 Hz no LFE, o tuning de fábrica do Quantum 610 nos dois ouvidos e envia o estéreo para a saída do headset. Enquanto ativo, ele vira a saída padrão; ao desligar ou sair do app, a saída do headset é restaurada.
- O tuning do 610 (360 Hz +3,5 dB, 2 kHz −2 dB, 13 kHz +5 dB) já faz parte da cadeia do Quantum Spatial. Enquanto ele está ativo, o EQ deixa de aplicar a correção JBL 610 para não duplicar as bandas; os perfis do EQ continuam funcionando por cima.
- Ao desligar cada efeito (ou sair do app), os processos `pipewire -c` auxiliares são encerrados e os nós somem do grafo.

Projeto não oficial, sem vínculo com a JBL ou Harman. "JBL" e "Quantum" são marcas de seus respectivos donos.
