#!/usr/bin/env bash
# graphify (Carlos, 7-dic-2026): mapa del código que se consulta en vez de leer archivo por archivo (ahorra tokens).
# Al abrir un chat instala la CLI si falta y rehace el mapa en segundo plano (~30 s). Solo código: tree-sitter local,
# GRAPHIFY_BACKEND=none, nada sale de la máquina. El mapa (graphify-out/) no se sube. Nunca rompe el arranque.
raiz="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
version="0.9.127"
nohup bash -c "
  command -v graphify >/dev/null 2>&1 || pip install -q 'graphifyy==$version' || uv tool install 'graphifyy==$version'
  cd '$raiz' && GRAPHIFY_BACKEND=none GRAPHIFY_VIZ_NODE_LIMIT=1 graphify update .
" >/tmp/graphify-arranque.log 2>&1 &
disown 2>/dev/null || true
exit 0
