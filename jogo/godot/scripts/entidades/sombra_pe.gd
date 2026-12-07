extends Node2D
## Sombra oval sob os pés (desenhada em pixels inteiros na resolução interna).
@export var raio := Vector2(9, 3)
func _draw() -> void:
	for y in range(-int(raio.y), int(raio.y) + 1):
		var w := int(raio.x * sqrt(1.0 - pow(float(y) / (raio.y + 0.5), 2)))
		draw_rect(Rect2(-w, y, w * 2, 1), Color(0.06, 0.03, 0.10, 0.45))
