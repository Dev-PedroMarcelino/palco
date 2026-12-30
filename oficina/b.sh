#!/bin/sh
# Roda um roteiro da oficina no Blender, sem janela. Uso: sh oficina/b.sh ossos [argumentos]
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}"
s=$1; shift
"$B" -b --factory-startup --python-exit-code 1 -P "$(dirname "$0")/$s.py" -- "$@" 2>&1 | grep -v "^00:\|^Blender\|^$\|^Info:\|^INFO\|| INFO:\|^Saved:\|^ Time:\|^Fra:"
