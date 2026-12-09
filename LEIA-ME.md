# Endereçamento de Alarme · Elétrica Ponte

App para cadastrar os endereços dos detectores de fumaça, botoeiras e demais dispositivos das centrais de alarme de incêndio Ascael (HORUS, 150 endereços por laço, e 1024).

**Abrir:** https://jprklink.github.io/enderecamento-alarme/

Funciona no computador, no tablet e no celular, também sem internet. Para instalar como app: no Chrome/Android, menu ⋮ → *Instalar app*; no iPhone (Safari), Compartilhar → *Adicionar à Tela de Início*.

## O que faz
- **Montar por locais:** garagens/subsolos, térreo, faixa de andares e ático, com quantidade de fumaça e botoeira de cada um. Depois cada local pode ser ajustado (uma garagem com mais detectores que a outra, temperatura, sirene, locais avulsos como Hall ou Pressurização).
- **Editar endereço por endereço:** texto em maiúsculas, sem acento, até 40 caracteres; "Empurrar" abre um endereço e desce os seguintes, "Puxar" apaga e sobe os seguintes; buscar e trocar texto; desfazer.
- **Importar** o arquivo da central (o arquivo sem extensão do HORUS Config / 1024Config) ou o relatório .txt da Ascael — do aparelho ou direto do Google Drive (botão *Abrir do Drive*, abre na pasta ASCAEL).
- **Saídas:** arquivo da central (mesmo formato do programa), relatório .txt no formato da Ascael, PDF de instalação agrupado por local (com caixa "instalado" e observação) e backup .json.

Os arquivos gerados foram conferidos com arquivos reais das centrais: importar e exportar de volta dá o arquivo idêntico, byte a byte.

## Onde ficam os dados
As obras ficam no aparelho e, com o **Google Drive conectado** (botão no topo), também na pasta *eletrica ponte › ALARME DE INCÊNDIO › ENDEREÇAMENTOS (APP)*: uma pasta por obra com o arquivo da central, o `.txt`, o PDF e o `obra.json` (dados do app). Tudo é salvo sozinho alguns segundos depois de cada alteração. Entrando com a mesma conta Google no computador e no tablet, as obras aparecem nos dois (vale a versão salva por último). Nada vai para o GitHub.

O login usa o projeto **eletrica-ponte-apps** do Google Cloud (conta eletricaponte@gmail.com), com permissão `drive.file`: o app só enxerga o que ele mesmo criou, a pasta escolhida e os arquivos abertos pelo seletor do Google.

Geração de PDF com jsPDF e jsPDF-AutoTable (licença MIT, ver arquivos LICENSE).
