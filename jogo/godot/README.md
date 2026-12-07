# Projeto Godot (nome do jogo provisório)

Godot **4.7.1** (GDScript, renderizador de compatibilidade). Plano: `../PLANO_DIRETOR.md` · Regras de arte: `docs/GUIA_DE_ESTILO.md` · Roteiro: `docs/ROTEIRO.md`.

## Arte (gerada e validada por regra)
```bash
python3 ferramentas/arte/paleta.py     # paleta mestra (42 rampas × 5 tons)
python3 ferramentas/arte/heroi.py      # geólogo: 4 direções, parado/andar
python3 ferramentas/arte/rochas.py     # 11 rochas (16 encaixes cada) + 4 chãos
python3 ferramentas/arte/validar.py    # reprova qualquer pixel fora das regras
python3 ferramentas/arte/prancha.py    # pranchas de revisão em arte/pranchas/
```

## Rodar
```bash
godot --path .                                   # vitrine jogável (WASD)
xvfb-run godot --path . -- --captura=out.png --quadros=60 --demo   # captura automática
```

## Estrutura
`arte/` sprites e tiles (PNG + JSON lateral) · `dados/` definições (.tres) · `cenas/` · `scripts/nucleo` (autoloads) ·
`scripts/dados` (classes de recurso) · `scripts/entidades` · `scripts/mundo` · `shaders/` · `ferramentas/arte/` · `docs/`
