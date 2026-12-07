class_name RochaDef
extends Resource
## Definição de uma rocha. Nova rocha = novo arquivo .tres em res://dados/rochas/ + tileset gerado.

@export var id: StringName
@export var nome: String
@export var classe: String            ## ex.: "Rocha ígnea plutônica"
@export_multiline var descricao: String
@export_range(1, 99) var dureza := 1  ## nível de ferramenta necessário
@export var resistencia := 4          ## golpes para quebrar com a ferramenta mínima
@export var tileset_parede: Texture2D ## 16 variações de encaixe (bits N=1 L=2 S=4 O=8: vizinho aberto)
@export var minerais_hospedados: Array[StringName] = []
