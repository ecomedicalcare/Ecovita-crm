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

## Agregadas el 20-dic-2026 (Carlos)

| Qué | Origen | Commit | Cómo entra | Licencia |
|---|---|---|---|---|
| ponytail (modo «senior perezoso»: lo más simple que funciona) | github.com/DietrichGebert/ponytail | c018488 | marketplace en `.claude/settings.json` (`ponytail@ponytail`) | MIT |
| obsidian (Markdown, Bases, Canvas, CLI de Obsidian, Defuddle) | github.com/obsidianmd/obsidian-skills | 43d0e1f | marketplace (`obsidian@obsidian-skills`) | MIT |
| ui-ux-pro-max (estilos, paletas, letras, gráficas, guías UX) | github.com/nextlevelbuilder/ui-ux-pro-max-skill | 1be577a | marketplace (`ui-ux-pro-max@ui-ux-pro-max-skill`) | MIT |
| spec-kit (desarrollo guiado por especificación: `/speckit-*`) | github.com/github/spec-kit | ef49c03 | `specify init --here --integration claude --script sh`: skills `speckit-*` aquí y `.specify/` en la raíz | MIT |

Notas para Ecognia:
- **ponytail** corre hooks de Node en cada sesión (solo archivos locales; su webhook queda vacío, no sale nada). Su
  «lo más corto» no rebaja las reglas de Carlos: el kit, las pruebas, la seguridad y el límite de 300 líneas mandan.
- **ui-ux-pro-max** es solo consulta: sus paletas, letras de Google Fonts, GSAP y estilos no se usan (marca
  `docs/marca-ecognia.md`, letra del sistema, sin letras externas). Nunca con `--persist`.
- **obsidian** sirve para leer o escribir notas y canvas de un vault; los documentos del repo siguen en Markdown normal.
- **spec-kit**: `.specify/memory/constitution.md` es la plantilla sin llenar; si se usa `/speckit-constitution`, la
  constitución resume `CLAUDE.md` y los 14 documentos de base (PR #495), sin reglas nuevas. Las especificaciones de
  spec-kit no reemplazan la ficha del módulo ni la aprobación de Carlos. Para actualizar: volver a correr
  `specify init --here --force --integration claude --script sh` y anotar el commit.
