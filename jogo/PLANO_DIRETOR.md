# Plano Diretor — Ouralém (jogo de geólogo)

Versão 1 · 07/12/2026 · Documento de pré-produção: análise, arquitetura técnica, direção de arte e planejamento.
Nada aqui é implementado antes da sua aprovação das decisões da seção 10.

Core Keeper é **referência de execução** (qualidade de pixel art, perspectiva, iluminação, animação, acabamento).
O **conteúdo** — história, universo, personagens, mecânicas, progressão — é seu. Nenhum sprite, interface,
personagem, item ou layout do Core Keeper será copiado ou recriado; quando a referência e a sua ideia
entrarem em conflito, vale a sua ideia.

---

## 1. Leitura da proposta

O que você pediu, consolidado das suas mensagens:

| Pilar | O que significa no jogo |
|---|---|
| **Você é um geólogo de exploração** | O herói não é guerreiro nem minerador genérico: ele observa, identifica, interpreta e só então extrai. Ferramentas são de campo (martelo, lupa, magnetômetro, bateia, caderneta). |
| **Reino perdido subterrâneo** | Uma civilização antiga (Ouralém) que vivia da mineração; ruínas, templos, galerias, mistério. |
| **Natureza dentro da terra** | Florestas, cachoeiras, selva, câmaras de cristal, zona vulcânica — biomas vivos e bonitos, não só pedra. |
| **Riquezas e jazidas** | O objetivo é descobrir depósitos minerais e tesouros. A descoberta é a recompensa central. |
| **Geologia coerente** | Todo minério aparece na rocha e no ambiente geológico corretos; o que se vê na tela é "lido" como um geólogo lê um afloramento. |
| **Estilo e resolução** | Pixel art top‑down no padrão de acabamento do Core Keeper, tom cartunesco/aventura ("Indiana Jones geólogo"), imagem nítida até 4K. |

**Ciclo central de jogo (o coração do projeto):**

```
 EXPLORAR ──► OBSERVAR ──► INTERPRETAR ──► EXTRAIR ──► PROGREDIR
 (biomas,      (lupa,        (caderneta:     (martelo,     (fabricar ferramentas,
  ruínas)       manchas,      rocha + min.    bateia,       abrir rochas mais duras,
                magnetôm.)    = jazida)       amostragem)   novas áreas, história)
       ▲                                                        │
       └────────────────────────────────────────────────────────┘
```

O que diferencia o jogo do gênero: **a geologia é o sistema de descoberta**. Quem entende que esmeralda está
no contato xisto‑pegmatito acha esmeralda mais rápido. O jogo ensina isso sem aula.

## 2. Sistemas necessários

| Sistema | Função | Prioridade |
|---|---|---|
| Mundo em blocos (chunks) | Mapa grande carregado aos pedaços; tiles editáveis (minerar/construir) | Fundação |
| Modelo geológico | Unidades de rocha, intrusões, falhas, alteração, mineralização → gera o mapa | Fundação |
| Movimento, câmera, colisão | Movimento fluido 8 direções, câmera suave pixel‑perfect | Fundação |
| Mineração | Dureza × ferramenta, rachaduras progressivas, quebra, coleta | Fundação |
| Iluminação 2D | Escuridão real, tochas, lava, cristais, fungos, raios de luz | Fundação |
| Salvar/carregar | Semente + diferenças por chunk, versões de formato, autosave | Fundação |
| Ferramentas de campo | Lupa (identificação), magnetômetro, bateia, teste de dureza/traço, amostragem | Núcleo |
| Caderneta de campo | Registro de rochas, minerais, jazidas, lore; o "pokédex" do geólogo | Núcleo |
| Inventário e fabricação | Itens, receitas, bancadas, tiers de ferramentas (bronze → aço → …) | Núcleo |
| Progressão | Rochas mais duras ↔ ferramentas melhores ↔ novas áreas ↔ capítulos da história | Núcleo |
| Criaturas e IA | Fauna das cavernas, máquinas de estado, comportamento por bioma | Núcleo |
| Combate | Golpes, esquiva, dano, recuo, feedback | Núcleo |
| Líquidos | Água, cachoeiras, rios (ouro aluvionar), lava | Núcleo |
| Estruturas feitas à mão | Ouralém, templos, armadilhas, salas de chefe — inseridas no mundo gerado | Conteúdo |
| Narrativa | Tábuas rúnicas, chefes, eventos (fuga do desabamento) | Conteúdo |
| Partículas e efeitos | Fragmentos de rocha por litologia, poeira, faíscas, brilho de minério | Acabamento |
| Áudio | Música por bioma, sons por material, ambiente (água, lava, vento) | Acabamento |
| Interface | HUD, inventário, caderneta, mapa, menus — mesma linguagem pixel | Acabamento |
| Entrada | Teclado+mouse, controle (gamepad); toque como opcional | Acabamento |
| Localização | Textos em arquivos (PT‑BR primeiro, EN depois) | Acabamento |

## 3. Escolha do motor

### Comparação

| Critério | **Godot 4** | Unity | Motor próprio HTML5 (protótipo atual) | Phaser / MonoGame |
|---|---|---|---|---|
| Tilemaps grandes e editáveis | ✅ `TileMapLayer`, terrenos/autotile nativos | ✅ | ⚠️ tudo feito à mão | ⚠️ parcial |
| Iluminação 2D | ✅ luzes 2D, oclusores, shaders | ✅ URP 2D | ⚠️ feito à mão em canvas | ❌/⚠️ |
| Partículas | ✅ GPU e CPU | ✅ | ⚠️ à mão | ⚠️ |
| Spritesheets e animação | ✅ `AnimatedSprite2D`, `AnimationPlayer` | ✅ | ⚠️ à mão | ✅ |
| Editor visual (montar Ouralém, ajustar) | ✅ | ✅ | ❌ | ❌ |
| Pixel‑perfect / escala inteira | ✅ nativo (stretch + escala inteira) | ⚠️ pacote extra | ✅ | ✅ |
| Exporta PC / Web / Android | ✅ / ✅ (GDScript) / ✅ | ✅ / ⚠️ pesado / ✅ | ❌ / ✅ / ⚠️ | varia |
| Licença e custo | MIT, grátis, sem royalties | licença e termos variáveis | grátis | grátis |
| Projeto em texto (versionável, eu consigo trabalhar nele por aqui) | ✅ cenas/recursos em texto | ⚠️ binários/YAML grandes | ✅ | ✅ |

### Decisão recomendada: **Godot 4 (versão estável mais recente), GDScript**

- Tem nativamente tudo que o padrão Core Keeper exige em 2D: tilemaps com camadas, autotile, luz 2D, partículas,
  animação, física, e escala inteira para pixel art nítido em qualquer resolução.
- O editor permite montar as áreas feitas à mão (Ouralém, templos, salas de chefe) visualmente — inclusive por você.
- O projeto é todo em texto: dá para versionar no Git e eu consigo gerar, editar e testar pela linha de comando
  (o Godot roda em modo sem janela aqui; o download pelo GitHub está acessível neste ambiente).
- **GDScript** e não C#: a exportação Web do Godot 4 não aceita C#, e queremos manter um link jogável no navegador
  para testes. Partes pesadas (geração do mundo) podem ir para *shaders* ou para uma extensão nativa no futuro, se necessário.
- Plataforma principal: **PC (Windows/Linux)**. Build Web para testes e demonstrações. Android depois, se quiser.

**Riscos a validar na Fase 0:** desempenho da build Web com mundo grande; exportação Web em modo
*single‑thread* funcionando dentro da página do Claude; custo da luz 2D com muitas fontes (ver 4.4).

### E o protótipo atual?

Ele vira **referência de design**, não base de código. Aproveitamos integralmente: a tabela geológica
(rochas, minerais, hospedeiras, propriedades), a lógica do gerador de mundo, a progressão (bronze/aço),
a história (tábuas, Guardião, Coração, fuga) e os biomas. O motor desenhado à mão em canvas não escala para
o nível de acabamento pedido (sem editor, arte toda em código, iluminação limitada).

## 4. Arquitetura técnica

### 4.1 Princípios
- **Orientado a dados:** rochas, minerais, biomas, itens, criaturas, receitas e estruturas são *arquivos de dados*
  (`Resource` .tres). Novo bioma/inimigo/item = novo arquivo + sprites, sem mexer no código central.
- **Composição:** entidades montadas com componentes (Vida, Caixa de dano, Minerável, Coletável, Emissor de luz,
  IA) em vez de herança profunda.
- **Eventos desacoplados:** um barramento de sinais (`Eventos`) liga sistemas (descoberta → caderneta → HUD → áudio).
- **Simulação separada do visual:** o estado do mundo vive em arrays compactos por chunk; os tilemaps só
  *mostram* esse estado. Isso facilita salvar, testar e gerar.

### 4.2 Singletons (autoloads)
| Nome | Responsabilidade |
|---|---|
| `BancoDados` | Carrega todas as definições (.tres) e indexa por id |
| `Eventos` | Barramento de sinais globais |
| `Mundo` | Chunks ativos, leitura/escrita de tiles, consultas geológicas |
| `Salvamento` | Perfis, autosave, versões de formato |
| `Audio` | Música por bioma com transição, sons posicionais, *pool* de vozes |
| `Configuracoes` | Vídeo, áudio, controles, idioma |

### 4.3 Mundo
- **Chunk = 32×32 tiles.** Carrega num raio em volta da câmera, descarrega longe; geração em *thread* (no PC).
- **Dados por tile (compactos):** litologia, minério, dano acumulado, piso, líquido, decoração, explorado, luz.
- **Camadas visuais:** chão → manchas/alteração → líquidos → paredes (face + topo) → minério → decoração → objetos/entidades (ordenadas por Y) → luz → partículas → interface.
- **Geração em etapas (pipeline geológico):**
  1. *Arcabouço geológico:* embasamento, sequência sedimentar, intrusões (granito, pegmatito, kimberlito), derrames (basalto), metamorfismo de contato, falhas.
  2. *Espaços abertos:* cavernas (dissolução no mármore/calcário, tubos de lava no basalto, galerias antigas).
  3. *Biomas:* derivados da geologia + água + luz (a floresta de cogumelos fica onde há umidade; a Caldeira onde há basalto e calor).
  4. *Mineralização por regras:* cada minério com hospedeira, controle estrutural e halo de alteração.
  5. *Estruturas feitas à mão:* Ouralém, templos, acampamento, salas de chefe — cenas montadas no editor e encaixadas.
  6. *População:* criaturas, plantas, itens.
- **Mundo determinístico pela semente** + **mundo fixo onde a história exige** (posições relativas de Ouralém e das tábuas).

### 4.4 Iluminação (o diferencial visual)
Duas camadas combinadas por *shader*:
1. **Grade de luz por tile** (calculada por propagação em largura, como a luz se espalha por cavernas):
   barata, funciona com centenas de tochas/cristais/fungos, recalcula só o chunk alterado. Vira uma textura
   suavizada (interpolação bilinear) que escurece e colore a cena.
2. **Luzes 2D pontuais do Godot** só para poucos destaques dinâmicos (lanterna do herói, explosões, golpe no chefe),
   com sombras suaves.
Mais: *bloom* leve em lava/cristais/minério brilhante, raios de luz nas aberturas, névoa colorida por bioma.

### 4.5 Salvamento
Semente + **somente as diferenças** de cada chunk (tiles minerados, tochas, construções) + estado do jogador,
caderneta e história. Formato binário versionado com conversão entre versões. Autosave e 3 perfis.

### 4.6 Desempenho (metas)
- 60 FPS estáveis em PC modesto (gráficos integrados) em 1080p; 4K sem perda perceptível.
- Desenho em lote (tilemaps), *pools* de partículas e projéteis, IA desligada fora da tela,
  luz recalculada por chunk, nada alocado por quadro nos sistemas quentes.
- Medição contínua com um cenário de teste padronizado (caminhada pela rota completa) — sempre registrado no Diário.

## 5. Direção de arte

### 5.1 Linguagem
- **Top‑down com leve 3/4**: o chão visto de cima; paredes com *topo* escuro e *face frontal* visível (dá altura e profundidade).
- **Formas legíveis, cartunescas e "gordinhas"**, contorno escuro colorido (nunca preto puro), sombreamento em 3–4 tons por material + 1 brilho.
- **Luz conta a história:** o mundo é escuro; tudo que importa emite ou reflete luz (minério, cristais, fungos, runas).
- **Proibido:** imagens genéricas, ícones de bancos de imagem, fontes do sistema, estilos misturados, mistura de tamanhos de pixel.

### 5.2 Geologia como linguagem visual
Cada rocha tem uma **textura diagnóstica** que um geólogo reconhece, e o jogador aprende a reconhecer:

| Rocha | Assinatura visual |
|---|---|
| Arenito | grãos claros, estratificação cruzada suave, tons ocre |
| Folhelho | laminação horizontal fina, cinza‑escuro; camadas de carvão preto brilhante |
| Granito | salpicado rosa/branco/preto (feldspato, quartzo, biotita) |
| Itabirito | bandas alternadas cinza‑metálico e vermelho‑ferrugem |
| Xisto | foliação ondulada com brilho de mica |
| Quartzito | maciço claro, açucarado; veios de quartzo leitoso |
| Mármore | branco com veios cinza; cavidades de dissolução |
| Basalto | preto‑azulado maciço, vesículas, disjunção colunar |
| Pegmatito | cristais grandes (feldspato rosa, quartzo, mica, turmalina negra) |
| Kimberlito | matriz verde‑azulada com fragmentos (xenólitos) |

Minério dentro da rocha segue o mesmo cuidado (veio, disseminado, geodo, camada, aluvião), e os **halos de alteração**
(manchas ferruginosas, verdes de cobre, amarelas de enxofre) são pistas visuais no chão.

### 5.3 Paleta
- **Paleta mestra** única (~64 cores) com rampas de cor que se reaproveitam em todo o jogo.
- **Sub‑paletas por bioma** (cada bioma tem cor dominante, cor de destaque e cor de luz):

| Bioma | Dominante | Luz/destaque |
|---|---|---|
| Acampamento | terra e lona | luz quente de lampião |
| Floresta dos Cogumelos | roxo e azul‑petróleo | bioluminescência ciano |
| Selva Subterrânea | verdes profundos | raios de luz amarelados |
| Vale das Cachoeiras | azul‑acinzentado | brilho da água e espuma branca |
| Caldeira | basalto preto e cinza | lava laranja, enxofre amarelo |
| Câmara dos Cristais | violeta e lilás | cristais ametista/rosa |
| Ouralém | arenito dourado e pedra entalhada | runas douradas, braseiros |

### 5.4 Interface
Mesma escala de pixel do mundo; painéis em *9‑slice* com moldura de couro/madeira/latão (equipamento de campo);
**fonte bitmap própria** com acentos do português; ícones de itens desenhados no mesmo estilo dos sprites.

## 6. Padrão de resolução

| Elemento | Tamanho |
|---|---|
| **Tile (grade)** | **16×16 px** |
| Face frontal da parede | 16×8 px (topo 16×16) |
| Herói e humanoides | ~16×24 px visíveis, quadro de 32×32 px |
| Criaturas pequenas / médias / grandes | 16×16 / 32×32 / 48–64 px |
| Chefes | 64–128 px |
| Ícones de itens | 16×16 px (32×32 na caderneta) |
| Tela base (resolução interna) | **480×270 px** (≈ 30×17 tiles visíveis) |

**Por que 16 px:** é a densidade da referência e mantém tudo coerente e produzível. A nitidez na tela vem da
**escala inteira**: 1080p = ×4, 1440p = ×5, 4K = ×8 — pixels perfeitamente quadrados, sem borrão.
Em telas que não dividem exato, o jogo mostra um pouco mais de mundo em vez de distorcer. Luz, *bloom*
e partículas finas são calculadas na resolução real do monitor, o que dá o aspecto "alta resolução" sem quebrar o pixel art.

**Animações** (10–12 quadros/s, 4 direções; esquerda espelhada):

| Ação | Quadros |
|---|---|
| Parado (respiração) | 4 |
| Andar | 6 |
| Correr | 6 |
| Martelar / minerar | 5 (com quadro de impacto + tremor de tela) |
| Usar lupa / bateia / magnetômetro | 4–6 cada |
| Golpe de combate | 4 |
| Esquiva | 4 |
| Dano / morte | 2 / 6 |
| Comemorar descoberta | 6 |

## 7. Biblioteca de assets e estrutura de pastas

```
ouralem/                         (projeto Godot)
├── project.godot
├── addons/                      (ferramentas de editor próprias)
├── dados/                       (definições .tres — o "conteúdo" do jogo)
│   ├── rochas/  minerais/  biomas/  itens/  receitas/
│   ├── criaturas/  estruturas/  dialogos/
├── arte/
│   ├── paleta/                  (paleta mestra + sub‑paletas, .gpl e .png)
│   ├── tiles/<bioma>/           (tilesets 16 px com autotile)
│   ├── personagens/jonas/       (spritesheets por ação)
│   ├── criaturas/<nome>/
│   ├── objetos/  itens/  minerais/
│   ├── efeitos/                 (partículas, impactos, brilhos)
│   ├── interface/               (painéis, ícones, fonte bitmap)
│   └── fontes_editaveis/        (arquivos-fonte .aseprite/.psd, fora do build)
├── audio/musica/  audio/sfx/<categoria>/
├── cenas/
│   ├── mundo/  entidades/  interface/  estruturas/ (Ouralém, templos…)
├── scripts/
│   ├── nucleo/                  (autoloads)
│   ├── mundo/                   (chunks, geração, luz, líquidos)
│   ├── componentes/             (vida, minerável, coletável, luz…)
│   ├── entidades/  ia/  interface/  ferramentas_campo/
├── shaders/
├── testes/                      (testes automáticos e cenário de desempenho)
└── docs/                        (este plano, guia de estilo, diário)
```

**Convenções:** nomes em português, `snake_case`; uma spritesheet por ação (`jonas_andar_baixo.png`), quadros
em grade fixa; cada asset novo passa pela checagem do guia de estilo (paleta, tamanho, contorno, luz).

## 8. Planejamento de desenvolvimento

Cada fase termina com uma entrega **jogável ou visível** e critérios de aceite. A ordem prioriza chegar
cedo a uma **fatia vertical** (um bioma completo, no padrão final) antes de multiplicar conteúdo.

| Fase | Entrega | Critério de aceite |
|---|---|---|
| **0 · Fundação** | Projeto Godot, pipeline pixel‑perfect, build Web/PC automatizada, cena de teste | Herói placeholder anda num mapa 16 px nítido em 1080p e 4K; build Web abre na página |
| **1 · Guia de estilo** | Paleta mestra, sub‑paletas, folha de estilo, Jonas com todas as animações, 3 rochas + 2 minérios de amostra | Você aprova o visual antes da produção em massa |
| **2 · Mundo vivo** | Chunks, gerador geológico (etapas 1–4), mineração com rachaduras e fragmentos, salvar/carregar | Mapa grande sem engasgos; minerar → salvar → recarregar mantém tudo |
| **3 · Luz e atmosfera** | Grade de luz, tochas, bloom, névoa, partículas por material | Cavernas escuras de verdade; 60 FPS com 200+ fontes de luz |
| **4 · Fatia vertical** | Acampamento + Floresta dos Cogumelos completos: lupa, magnetômetro, caderneta, inventário, bancada, bronze, 2 criaturas, música | 20–30 min de jogo no padrão final de acabamento — **marco principal** |
| **5 · Geologia completa** | Todas as rochas/minerais, bateia, teste de dureza e traço, amostragem, aço | Cada minério só na hospedeira certa (validado por teste automático) |
| **6 · Biomas** | Selva, Cachoeiras, Caldeira, Cristais (tiles, fauna, efeitos, música) | Cada bioma passa no checklist do guia de estilo |
| **7 · Ouralém e história** | Cidade feita à mão, tábuas, armadilhas, Guardião, Coração, fuga | Jogo completo do início ao fim |
| **8 · Acabamento** | Interface final, controle, opções, áudio final, localização EN, otimização, builds | Metas de desempenho atingidas; sem erros conhecidos |

Ao longo de todas as fases: diário de desenvolvimento, testes automáticos (geração, salvamento, rota completa)
e capturas/vídeos de progresso a cada entrega.

## 9. Riscos e limitações (com franqueza)

- **Produção de arte.** O acabamento do Core Keeper vem de uma equipe de artistas de pixel. Eu produzo os sprites
  e tiles com regras rígidas (paleta, grade, contorno, luz) e reviso cada lote em capturas ampliadas, mas a
  qualidade final da arte é o ponto mais exigente do projeto. Se em algum momento você tiver um artista de pixel,
  o guia de estilo e a estrutura de pastas servem diretamente para ele. Por isso a Fase 1 pede sua aprovação visual.
- **Web.** Godot no navegador é mais pesado que no PC; a build Web é para testes, a experiência principal é a do PC.
- **Escopo.** A fatia vertical (Fase 4) é o ponto de checagem: se o padrão não estiver lá, corrigimos antes de produzir mais.

## 10. Decisões que preciso de você

1. **Motor:** Godot 4 + GDScript (recomendado)?
2. **Tile de 16 px** com escala inteira (recomendado), ou manter 32 px como no protótipo (mais detalhe por tile, mais trabalho de arte, menos próximo da referência)?
3. **Plataforma principal:** PC (recomendado), com build Web para testes? Celular entra no plano?
4. **Personagem e história:** mantemos Jonas Pedreira, Ouralém, as tábuas, o Guardião e a fuga?
5. **Mundo:** híbrido (gerado pela geologia + Ouralém e pontos da história feitos à mão) — recomendado — ou totalmente fixo?

Com as respostas, começo pela Fase 0 e Fase 1.
