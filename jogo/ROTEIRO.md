# Roteiro de melhorias — semana de 07 a 14/12/2026

Cada ciclo automático pega o **primeiro item pendente**, implementa, testa no navegador (Playwright: sem erros
de console, jogo inicia, piloto automático completa a rota), faz commit/push e republica a página jogável.
Ao terminar, marca o item com `[x]` e a data, e anota no Diário abaixo.

## Desempenho e montagem
- [ ] Trailer: reenquadrar a tomada da pedra rolante (câmera ao sul mostrando a pedra perseguindo o geólogo)
- [ ] Medir tempo de quadro (1080p e 4K) e registrar no Diário como linha de base
- [ ] Pré-renderizar o piso em blocos (chunks 16×16) e redesenhar só o que mudou
- [ ] Iluminação: cache das luzes estáticas por bloco; evitar alocações por quadro (Map de linhas, arrays)
- [ ] Limitar partículas por distância/visibilidade; pool de objetos
- [ ] Empacotar o jogo em um único `ouralem.html` (build simples em Node) para distribuição

## Jogabilidade e geologia
- [ ] Salvar/carregar progresso (localStorage com try/catch) + menu "Continuar"
- [ ] Tutorial no acampamento: placas explicando martelo, lupa, magnetômetro e bateia
- [ ] Mini-jogo de identificação: teste de dureza (escala de Mohs) e de traço ao registrar uma jazida
- [ ] Amostragem de canal: marcar e coletar amostras numa parede mineralizada (bônus de valor)
- [ ] Penhascos de verdade no Vale das Cachoeiras (degraus com rampas) e mais quedas d'água
- [ ] Mais variação de cavernas: bolsões com geodos gigantes, galerias de mina abandonada com trilhos
- [ ] Balanceamento: rodar a rota completa com o piloto e ajustar vida/dano/custos de fabricação
- [ ] Segundo chefe opcional na Caldeira (salamandra gigante de basalto)

## Arte, som e interface
- [ ] Autotiling das bordas das paredes (cantos arredondados, musgo/cristais nas quinas)
- [ ] Animações extras do geólogo (bateia, lupa, comemorar descoberta)
- [ ] Menu de opções: volume, zoom, tela cheia, mostrar FPS
- [ ] Interface de toque revisada para celular (tamanho dos botões, joystick)
- [ ] Música por bioma e sons de passos por tipo de piso
- [ ] Atualizar artes conceituais e vídeos ao final da semana

## Diário
- 07/12 — Recebida a Diretriz Mestre: ciclos automáticos pausados; plano em PLANO_DIRETOR.md aguardando aprovação.
- 07/12 — Versão jogável publicada; artes conceituais (4K) e vídeos gerados.
