extends Node2D
## Cena‑vitrine da Fase 0/1: uma galeria de caverna com relações geológicas coerentes
## (xisto encaixante cortado por granito e por um dique de pegmatito, banda de itabirito,
## lente de mármore, dique de basalto, sequência arenito/folhelho e uma chaminé de kimberlito).
## Uso em linha de comando: -- --captura=arquivo.png --quadros=N --demo

const T := 32
const MAPA := [
	"EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE",
	"EXXXXXXXXXXPPXXXXXXXXIIIIIXXXXAAAAAAAAAE",
	"EXXXXXXXXXXPPXXXXXXXIIIIIIIXXXAAAAAAAAAE",
	"EXXGGGGXXXX..PXXXXXXIII...IIXXFFFFFFFFFE",
	"EXGGGGGGX.....PXXX.......IIIX...FFFFAAAE",
	"EXGGGGGG.......PX..........I.....FFAAAAE",
	"EXGGGGG...;;....P.................,,AAAE",
	"EXXGGGG..;;;;.........MMM.........,,,FFE",
	"EXXXGG...;;;;........MMMMM.........,,FFE",
	"EXXXX.....;;........MMMMMM..........,FFE",
	"EXXX.................MMMM...........QQQE",
	"EXXX................................QQQE",
	"EBBX........................KKK.....QQQE",
	"EXBBX......................KKKKK....QQQE",
	"EXXBBX.......XXXX.........KKKKKK...QQQQE",
	"EXXXBB......XXXXX..........KKKK...QQQQQE",
	"EXXXXBB......XXX..................QQQQQE",
	"EXXXXXBB.........................QQQQQQE",
	"EXXXXXXBB.......;;;;.......,,,..QQQQQQQE",
	"EXXXXXXXBB....;;;;;;;.....,,,,.QQQQQQQQE",
	"EXXXXXXXXBBXXXXXXXXXXXXXXXXXXXXQQQQQQQQE",
	"EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE",
]
const ROCHA := {"E": "embasamento", "X": "xisto", "G": "granito", "P": "pegmatito", "I": "itabirito",
	"M": "marmore", "B": "basalto", "A": "arenito", "F": "folhelho", "Q": "quartzito", "K": "kimberlito"}
const CHAO := {".": "terra", ";": "musgo", ",": "areia"}

@onready var chao: TileMapLayer = $Chao
@onready var sombras: Node2D = $Sombras
@onready var mundo: Node2D = $Mundo
@onready var heroi: CharacterBody2D = $Mundo/Heroi

var _quadros := 0
var _args := {}

func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=")
		_args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	_montar_chao()
	_montar_paredes()
	heroi.global_position = Vector2(14 * T + 16, 11 * T + 20)
	if _args.has("demo"):
		heroi.rota.assign([Vector2(19 * T, 11 * T), Vector2(19 * T, 6 * T), Vector2(12 * T, 6 * T), Vector2(12 * T, 11 * T)])

func _celula(x: int, y: int) -> String:
	if y < 0 or y >= MAPA.size() or x < 0 or x >= MAPA[0].length():
		return "E"
	return MAPA[y][x]

func _parede(x: int, y: int) -> bool:
	return ROCHA.has(_celula(x, y))

func _montar_chao() -> void:
	var ts := TileSet.new()
	ts.tile_size = Vector2i(T, T)
	var fontes := {}
	for nome in ["terra", "musgo", "areia", "pedra"]:
		var src := TileSetAtlasSource.new()
		src.texture = load("res://arte/tiles/chao/%s.png" % nome)
		src.texture_region_size = Vector2i(T, T)
		for i in 4:
			src.create_tile(Vector2i(i, 0))
		fontes[nome] = ts.add_source(src)
	chao.tile_set = ts
	for y in MAPA.size():
		for x in MAPA[0].length():
			var c := _celula(x, y)
			var nome: String = CHAO.get(c, "terra")
			var v := int(abs(hash(Vector2i(x, y)))) % 4
			chao.set_cell(Vector2i(x, y), fontes[nome], Vector2i(v, 0))

func _montar_paredes() -> void:
	var grad := Gradient.new()
	grad.set_color(0, Color(0.05, 0.02, 0.09, 0.62))
	grad.set_color(1, Color(0.05, 0.02, 0.09, 0.0))
	var tex_sombra := GradientTexture2D.new()
	tex_sombra.gradient = grad
	tex_sombra.width = T
	tex_sombra.height = 12
	tex_sombra.fill_from = Vector2(0, 0)
	tex_sombra.fill_to = Vector2(0, 1)
	for y in MAPA.size():
		for x in MAPA[0].length():
			if not _parede(x, y):
				continue
			var rocha: RochaDef = BancoDados.rocha(ROCHA[_celula(x, y)])
			var bits := (0 if _parede(x, y - 1) else 1) | (0 if _parede(x + 1, y) else 2) \
				| (0 if _parede(x, y + 1) else 4) | (0 if _parede(x - 1, y) else 8)
			var s := Sprite2D.new()
			var at := AtlasTexture.new()
			at.atlas = rocha.tileset_parede
			at.region = Rect2(bits * T, 0, T, T + 24)
			s.texture = at
			s.centered = false
			s.offset = Vector2(0, -(T + 24))
			s.position = Vector2(x * T, (y + 1) * T)   # ordenação pela base da célula
			mundo.add_child(s)
			var corpo := StaticBody2D.new()
			var forma := CollisionShape2D.new()
			var ret := RectangleShape2D.new()
			ret.size = Vector2(T, T)
			forma.shape = ret
			forma.position = Vector2(T / 2.0, T / 2.0)
			corpo.position = Vector2(x * T, y * T)
			corpo.add_child(forma)
			add_child(corpo)
			if bits & 4:  # sombra de contato no chão, ao pé da face
				var sh := Sprite2D.new()
				sh.texture = tex_sombra
				sh.centered = false
				sh.position = Vector2(x * T, (y + 1) * T)
				sombras.add_child(sh)

func _process(_dt: float) -> void:
	_quadros += 1
	if _args.has("captura") and _quadros == int(_args.get("quadros", "90")):
		var img := get_viewport().get_texture().get_image()
		img.save_png(_args["captura"])
		print("captura salva: ", _args["captura"], " ", img.get_size())
		get_tree().quit()
