# Roteiro — projeto Godot

Cada ciclo: pega o primeiro item pendente, implementa, roda `validar.py` (100% aprovado), abre a vitrine no Godot
sem erros, olha capturas ampliadas, faz commit/push e registra no Diário.

## Fase 0/1 — fundação e guia de estilo (em andamento)
- [x] Projeto Godot 4.7.1 pixel‑perfect (960×540, escala inteira), autoloads, recursos de dados de rochas
- [x] Paleta mestra, modelador por regras, validador (R01–R13), pranchas de revisão
- [x] Geólogo: 4 direções, parado e andar — 100% nas regras
- [x] 11 rochas com textura diagnóstica + 16 encaixes; 4 tipos de chão
- [ ] **Aprovação visual do usuário** (pranchas + captura da vitrine)
- [ ] Topo das paredes: 3 variações por rocha sorteadas por célula (acabar com a repetição)
- [ ] Mármore: veios sem repetição; pegmatito: cristais sem "buracos" escuros
- [ ] Encaixe de chão (bordas suaves entre terra/musgo/areia) — 16 variações de transição
- [ ] Animação de martelar (lado/frente/costas, 5 quadros, quadro de impacto) + martelo geológico
- [ ] Animações: usar lupa, bateia, magnetômetro, comemorar descoberta
- [ ] Fonte bitmap própria (com acentos) e painel 9‑slice no mesmo estilo
## Fase 2 — mundo vivo
- [ ] Chunks 32×32 com TileMapLayer (paredes em camada com ordenação Y), colisão por chunk
- [ ] Gerador geológico em etapas (arcabouço → cavernas → biomas → mineralização → estruturas)
- [ ] Mineração com rachaduras progressivas e fragmentos por litologia
- [ ] Salvar/carregar (semente + diferenças por chunk)
## Fase 3 — luz e atmosfera
- [ ] Grade de luz por tile (propagação) + shader; tochas, fungos, cristais, lava
- [ ] Bloom leve, névoa por bioma, partículas

## Diário
- 07/12 — Decisões: Godot, 32 px, PC, mundo híbrido, sprites com regras rígidas. Fundação criada; 16/16 arquivos de arte aprovados.
