# Jonas Pedreira e o Reino Perdido de Ouralém

Jogo 2D de exploração **geológica** em pixel art (vista 3/4, inspirado no estilo de jogos como Core Keeper).
O geólogo Jonas Pedreira desce por um poço esquecido e encontra Ouralém, uma cidade-reino perdida sob a terra,
com florestas de cogumelos luminosos, selvas, cachoeiras, uma caldeira vulcânica e uma câmara de cristais.

**Como jogar:** abra `index.html` em um navegador (Chrome, Edge, Firefox). Não precisa instalar nada nem de internet.

## Controles
| Tecla | Ação |
|---|---|
| WASD / setas | mover |
| Espaço / clique esquerdo (segurar) | martelo geológico — escavar rocha, coletar minério, atacar |
| E | interagir · bateia na água com brilho de ouro |
| T / clique direito | colocar tocha |
| Q | magnetômetro: detecta anomalias minerais e revela minério através da rocha |
| Mouse sobre a rocha | lupa: identifica a rocha e o minério |
| J / Tab | caderneta de campo (fichas de minerais e rochas) |
| M | mapa geológico |
| Esc | pausa · K liga/desliga o som |

No celular/tablet aparecem joystick e botões na tela.

## Geologia do jogo (coerente com a realidade)
Cada mineral só aparece na rocha hospedeira correta:

| Mineral | Onde está | Por quê |
|---|---|---|
| Carvão | camadas no folhelho (Floresta/Acampamento) | restos vegetais em bacias sedimentares |
| Malaquita (Cu) | arenito oxidado, com solo manchado de verde | zona de oxidação de cobre sedimentar |
| Cassiterita (Sn) | veios de greisen no granito (Selva) | fluidos tardios do granito |
| Hematita (Fe) | itabirito bandado (Selva) | formação ferrífera bandada, como no Quadrilátero Ferrífero |
| Ouro | veios de quartzo no quartzito **e** no leito dos rios (bateia) | ouro de aluvião concentrado rio abaixo |
| Turmalina | diques de pegmatito (Cachoeiras) | pegmatitos ricos em boro |
| Rubi | mármore (Ouralém) | coríndon com cromo em calcário metamorfizado |
| Ametista | geodos no basalto (Caldeira) | bolhas de gás preenchidas por quartzo, como em Ametista do Sul (RS) |
| Enxofre | ao redor das fumarolas | sublimação de gases vulcânicos |
| Diamante | chaminé de kimberlito (Cristais) | trazido de >150 km de profundidade |
| Esmeralda | xisto em contato com pegmatito (Cristais) | berilo + cromo |

Progressão: martelo de **bronze** (cobre da malaquita + estanho da cassiterita) quebra basalto, pegmatito e kimberlito;
martelo de **aço** (ferro da hematita + carbono do carvão) escava mais rápido.

## Missão
1. Registrar as 12 jazidas na caderneta. 2. Encontrar as 3 Tábuas Rúnicas (Caldeira, Cristais, Cachoeiras).
3. Encaixá-las no Portal Rúnico e derrotar o Guardião de Ouralém. 4. Pegar o Coração de Ouralém.
5. Fugir do desabamento até o elevador do acampamento.

## Técnica
HTML5 Canvas + JavaScript puro, sem dependências. Mundo gerado proceduralmente (`?semente=123` na URL troca o mundo).
Toda a arte (pixel art) e o áudio são gerados por código. Renderiza nítido em qualquer resolução (até 4K).
Arquivos: `js/core.js` (ruído, cores), `js/world.js` (geologia e geração), `js/sprites.js` (pixel art),
`js/game.js` (regras), `js/render.js` (desenho, luz e interface), `js/audio.js` (som), `js/main.js` (entrada e loop).
`arte/` contém artes conceituais e vídeos; `ferramentas/` os scripts que os geram.
