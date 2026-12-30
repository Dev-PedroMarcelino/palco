# Palco

Um cenário 3D para a música que está tocando no computador. Três temas, todos personalizáveis:

- **Toca-discos**: a capa fica apoiada na mesa. Quando a música muda, um par de mãos troca a capa e o disco.
- **Banda de caveiras**: o lugar do show muda com a música (cripta, inferno, beco neon, cemitério) e a capa aparece nos telões. Na troca, os telões perdem o sinal.
- **Lago**: um sapo no violão e uma garça no tambor. A capa é o reflexo da lua na água. Na troca, o sapo joga uma pedrinha e a nova se forma quando a água acalma.

Funciona com o Spotify e outros apps de música, no Windows 10/11 e no macOS 13 ou mais novo. Sem conta e sem login para ver capa, controlar e assistir. Ligar a conta do Spotify libera fila, playlists e busca.

## Usar

| Tecla | Faz |
|---|---|
| Espaço, ← e → | Tocar ou pausar, anterior, próxima |
| ↑ e ↓, M | Volume, mudo |
| 1, 2, 3 | Trocar de tema |
| P | Personalizar |
| B | Músicas: fila, playlists, busca e conexão |
| L, F | Letra, tela cheia |

## Montar

Precisa de Node 20 ou mais novo e Rust 1.89 ou mais novo. No Windows, também as ferramentas de C++ da Microsoft; no Mac, as do Xcode.

```
npm install
npm run dev        # só a tela, no navegador, com músicas de mentira
npm run app        # o app de verdade, em desenvolvimento
npm run app:build  # instalador do sistema em que você está
```

Sem um Mac por perto: no GitHub, em Actions > Montar > Run workflow, escolha o sistema. O pacote sai no fim da página da execução.

`PALCO_FAKE=1` abre o app com um player de mentira. `PALCO_DATA=pasta` usa outra pasta de dados.

No Mac, o sistema pede duas permissões: controlar o Spotify (para saber o que toca) e gravar o áudio do sistema (para a cena seguir o ritmo; precisa do macOS 14.6). Sem a segunda, a cena segue um ritmo próprio.

## O que sai do computador

- Título e artista vão para o [LRCLIB](https://lrclib.net) (letra) e para a busca do iTunes (estilo da música). As duas coisas se desligam em Personalizar.
- Com a conta ligada, o app fala com a API do Spotify. A chave fica no cofre do Windows; no Mac, num arquivo que só o seu usuário lê.
- O som é analisado na hora, no próprio computador. Nada é gravado nem enviado.

## Pastas

- `src/`: a tela. `cenas/` são os três temas, `motor/` é o desenho 3D, `ui/` são os controles.
- `src-tauri/`: o app. `motor/`: música (`som`), internet (`nuvem`) e análise do som (`ouvido`).
- `oficina/`: os scripts do Blender que esculpem os modelos de `public/modelos`.

## Crédito

Nasceu do [Discko](https://github.com/yagodaoud/Discko), de Yago Andrade (MIT). `motor/base`, `motor/som` e `motor/nuvem` vêm dele. Os modelos, as cenas e a tela são novos.
