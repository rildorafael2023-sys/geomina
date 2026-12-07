# Guia de Estilo — regras rígidas de sprites

**Princípio:** nenhum pixel entra no jogo sem passar pelo validador automático
(`python3 ferramentas/arte/validar.py`). Uma regra quebrada reprova o arquivo inteiro; não existe "exceção visual".
As regras abaixo são as mesmas que o validador aplica (código entre parênteses).

## 1. Grade e escala
| Item | Padrão |
|---|---|
| Grade do mundo | **32×32 px** |
| Parede (bloco 3/4) | topo 32×32 + face frontal 32×24 = quadro **32×56**; a base da face coincide com a base da célula |
| Encaixe de parede | 16 variações por rocha (bits do vizinho **aberto**: N=1, L=2, S=4, O=8) |
| Chão | 32×32, 4 variações por tipo, emendável nas 4 bordas |
| Personagens humanoides | quadro **64×64**, pés (âncora) em **x=32, y=58**, altura ≈ 40 px (1,25 tile) |
| Resolução interna | **960×540** (30×17 tiles) — ampliação inteira: 1080p ×2, 4K ×4 |
| Animação | 10 quadros/s; 4 direções (esquerda é desenhada à parte da direita, nunca espelhada após o sombreamento) |

## 2. Cor
- **R02 — Só a paleta mestra.** 42 rampas × 5 tons (`arte/paleta/mestra.*`). Cor fora da paleta reprova.
- Tons de toda rampa: **0 tinta** (contorno), **1 sombra**, **2 base**, **3 luz**, **4 brilho**.
  Sombras puxam para azul‑violeta, luzes para amarelo quente (deslocamento de matiz em OKLCH).
- **R03 — Nunca preto nem branco puros.** A tinta é sempre colorida (escura na matiz do material).
- **R05 — Limite de cores por quadro:** personagens ≤ 32, ícones ≤ 16, chão ≤ 20, paredes ≤ 22.
- **R01 — Sem semitransparência** na arte (transparência e brilho suave só no motor: luz, sombra, partículas).

## 3. Forma e contorno (sprites)
- **R06 — Silhueta 100% contornada em tinta**, 1 px, na tinta da rampa vizinha.
- **R07 — Contorno sem engrossar:** nenhum bloco 2×2 de tinta.
- Peças sobrepostas (braço sobre tronco, cabeça sobre lenço) ganham linha de separação pelo contorno da peça da frente.
- **R08 — Sem pixels órfãos:** pixel cuja cor não aparece em nenhum dos 8 vizinhos. Grãos, olhos e detalhes têm ≥ 2 px.
  Tolerância: sprites ≤ 3 por quadro, chão ≤ 6, paredes ≤ 8.

## 4. Luz e volume
- **R10 — Luz única de cima‑esquerda.** Em ≥ 80% da área, cada região de material é mais clara no lado de cima‑esquerda.
- **R12 — Nada chapado:** toda região de material com ≥ 32 px e espessura ≥ 3 px usa pelo menos 3 tons.
- Sombra projetada: aba do chapéu escurece o rosto (2 px); queixo escurece o peito (1 px).
- Volumes: `esf` (cabeça, chapéu, mochila) = ponto de luz em cima‑esquerda; `cil` (tronco, braços, pernas) = cilindro iluminado pela esquerda.

## 5. Animação
- **R11 — Pés no chão:** em animações de solo, o pixel mais baixo de todo quadro está na âncora (y=58).
- **R11 — Sem "respiração" de tamanho:** a área do sprite varia no máximo 30% dentro de uma animação.

## 6. Cenário
- **R09 — Chão emendável:** a junta que dá a volta no tile não pode ser mais contrastada que as juntas internas (tolerância 1,5×).
- **R13 — Chão não compete com personagens:** sem tom de brilho e no máximo 6% de tinta.
  Variação de grande escala do chão vem do motor (shader em coordenadas do mundo), não do tile.
- Topo de parede = massa escura (tinta + sombra) na matiz da rocha; a **face** carrega a textura diagnóstica.
- Lábio iluminado na aresta topo/face; sombra de contato no chão ao pé da face (motor).

## 7. Geologia como linguagem visual
Cada rocha tem textura diagnóstica na face — o jogador aprende a reconhecê‑la como um geólogo:

| Rocha | Assinatura |
|---|---|
| Arenito | estratos claros, planos de acamamento, estratificação cruzada, grãos de brilho |
| Folhelho | laminação fina, fissilidade (trincas horizontais) |
| Granito | salpicado: quartzo claro, biotita preta, feldspato rosado (grãos ≥ 2 px) |
| Itabirito | bandas onduladas de hematita (cinza metálico) e jaspe (vermelho) |
| Xisto | foliação ondulada com brilho de mica |
| Quartzito | maciço claro, fraturas |
| Mármore | branco com veios cinza |
| Basalto | escuro, disjunção colunar, vesículas |
| Pegmatito | cristais gigantes (feldspato, quartzo, turmalina negra, mica) |
| Kimberlito | matriz verde‑azulada com xenólitos angulosos |
| Embasamento (gnaisse) | bandamento contorcido cinza/rosa |

## 8. Fluxo de produção
1. Desenhar a forma da peça em ASCII (`ferramentas/arte/*.py`) — só forma e material.
2. O modelador aplica sombreamento, sombra projetada, contorno e limpeza por regra.
3. `validar.py` precisa aprovar 100% dos arquivos.
4. `prancha.py` gera as pranchas de revisão (`arte/pranchas/`) para aprovação visual.
5. Só então o asset é usado no motor.
