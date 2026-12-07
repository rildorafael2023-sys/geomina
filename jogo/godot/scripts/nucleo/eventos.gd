extends Node
## Barramento de sinais globais: sistemas conversam por aqui, sem se conhecerem.

signal rocha_identificada(rocha_id: StringName)
signal mineral_descoberto(mineral_id: StringName, celula: Vector2i)
signal parede_quebrada(rocha_id: StringName, celula: Vector2i)
