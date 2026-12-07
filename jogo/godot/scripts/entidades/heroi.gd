extends CharacterBody2D
## Geólogo controlável. Animações lidas da folha gerada (arte/personagens/heroi/heroi.png + .json).

const FOLHA := "res://arte/personagens/heroi/heroi"
@export var velocidade := 92.0       # px/s na resolução interna
@export var aceleracao := 900.0
@export var atrito := 1100.0

var direcao := "frente"
var rota: Array[Vector2] = []        # piloto automático (demonstrações e testes)
@onready var sprite: AnimatedSprite2D = $Sprite

func _ready() -> void:
	sprite.sprite_frames = _montar_quadros()
	sprite.play("parado_frente")

func _montar_quadros() -> SpriteFrames:
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(FOLHA + ".json"))
	var tex: Texture2D = load(FOLHA + ".png")
	var q: Array = meta["quadro"]
	var sf := SpriteFrames.new()
	sf.remove_animation("default")
	for a in meta["animacoes"]:
		sf.add_animation(a["nome"])
		sf.set_animation_speed(a["nome"], meta.get("fps", 10))
		sf.set_animation_loop(a["nome"], true)
		for i in int(a["quadros"]):
			var at := AtlasTexture.new()
			at.atlas = tex
			at.region = Rect2(i * q[0], int(a["linha"]) * q[1], q[0], q[1])
			sf.add_frame(a["nome"], at)
	sprite.offset = Vector2(-meta["ancora"][0], -meta["ancora"][1])
	sprite.centered = false
	return sf

func _physics_process(dt: float) -> void:
	var entrada := Input.get_vector("mover_esquerda", "mover_direita", "mover_cima", "mover_baixo")
	if rota.size() > 0:
		var alvo := rota[0]
		if global_position.distance_to(alvo) < 4.0:
			rota.pop_front()
		else:
			entrada = global_position.direction_to(alvo)
	if entrada.length() > 0.01:
		velocity = velocity.move_toward(entrada.normalized() * velocidade, aceleracao * dt)
	else:
		velocity = velocity.move_toward(Vector2.ZERO, atrito * dt)
	move_and_slide()
	_animar(entrada)

func _animar(entrada: Vector2) -> void:
	if entrada.length() > 0.01:
		if absf(entrada.x) > absf(entrada.y) * 1.1:
			direcao = "direita" if entrada.x > 0 else "esquerda"
		else:
			direcao = "frente" if entrada.y > 0 else "costas"
	var nome := ("andar_" if velocity.length() > 12.0 else "parado_") + direcao
	if sprite.animation != nome:
		sprite.play(nome)
