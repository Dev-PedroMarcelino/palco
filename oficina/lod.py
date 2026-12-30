"""Versões bem leves de alguns ossos, para montes de caveira e plateia. Mesmo atlas."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *

limpa()
bpy.ops.import_scene.gltf(filepath=os.path.join(SAIDA, "ossos.glb"))
obs = []
for n, t in (("cranio", 1300), ("mandibula", 420), ("antebraco", 180), ("mao_garra", 700), ("mao_punho", 700), ("femur", 200)):
    o = bpy.data.objects[n]
    ativa(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.object.mode_set(mode="OBJECT")
    reduz(o, t)
    o.name = n + "_leve"
    obs.append(o)
exporta(obs, "ossos_leve")
