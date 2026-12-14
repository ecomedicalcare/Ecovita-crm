# Skills de fuentes externas

Copiadas aquí para que se carguen en cada chat y en cada cuenta (Carlos, 14-dic-2026). Para actualizarlas, se vuelven a
copiar desde su repo y se anota el commit. Mandan siempre `CLAUDE.md`, el kit y las skills de Ecognia: si una de estas choca,
no se sigue en lo que choque.

| Skills | Origen | Commit | Licencia |
|---|---|---|---|
| api-designer, brand-guidelines, code-reviewer, d3js-visualization, docker-workflow, env-config, error-detective, git-advanced, internal-comms, markdown-pro, mcp-builder, pdf, pptx, sql-expert, webapp-testing, xlsx | github.com/AutumnsGrove/ClaudeSkills | cf6f6fb | «para demostración y educación» (README del repo) |

Notas para Ecognia:
- `d3js-visualization` es solo referencia: las gráficas del CRM van con Chart.js y `kit/graficas` (skill `crm-data-viz`).
- `brand-guidelines` es genérica: la marca es `docs/marca-ecognia.md`.
- `sql-expert`: la base es PostgreSQL con `sel`/`uno`/`ej` y migraciones en `sql/pg/` (skill `ecognia-arquitectura`).
- `pdf`, `pptx` y `xlsx` usan Python; los impresos del CRM siguen su propio flujo (`auditor-impresos`).

Los plugins de **n8n-skills** (czlonkowski) y **webhook-skills** (Hookdeck) no se copian: entran como marketplaces en
`.claude/settings.json` y Claude Code los baja solo.
