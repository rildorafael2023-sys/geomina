extends Node
## Carrega todas as definições de dados (res://dados/**) e indexa por id.

var rochas: Dictionary = {}   # StringName -> RochaDef

func _ready() -> void:
	_carregar("res://dados/rochas", rochas)

func _carregar(pasta: String, destino: Dictionary) -> void:
	for arq in ResourceLoader.list_directory(pasta):
		if arq.ends_with(".tres"):
			var r: Resource = load(pasta.path_join(arq))
			if r and "id" in r:
				destino[r.id] = r

func rocha(id: StringName) -> RochaDef:
	return rochas.get(id)
