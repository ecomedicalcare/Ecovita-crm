#!/usr/bin/env bash
# Gancho PreToolUse de graphify: sugiere consultar el mapa antes de buscar o leer. Si graphify aún no está, no hace nada.
command -v graphify >/dev/null 2>&1 || exit 0
exec graphify hook-guard "$1"
