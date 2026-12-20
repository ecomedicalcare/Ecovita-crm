# AGENTS.md · Cómo trabaja la IA en Ecognia

> Para cualquier agente (Codex, Cursor, Claude Code…). **Las reglas completas y obligatorias están en `CLAUDE.md`**,
> que manda si algo choca. Este archivo es el resumen de una página.

## El proyecto
**Ecognia**: CRM de una clínica de República Dominicana (agenda, expediente, PACS, documentos, facturación e-CF,
nómina) en React 19 + Next.js 15 + PostgreSQL. Dueño y quien aprueba todo: **Carlos**. Se responde en español.

## Antes de tocar nada
Lee `docs/traspaso.md` (dónde quedamos) y lo que toque de: `docs/PRD.md`, `docs/DESIGN_SYSTEM.md`,
`docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/TESTING.md`, el plan del
tema (`docs/planes.md`) y la ficha del módulo (`docs/modulos/<clave>.md`). Si lo pedido choca con ellos, dilo antes.

## Cómo trabajas
1. Primero una propuesta (archivos, base, API, pruebas, cómo se verá). Carlos aprueba; luego se construye.
2. Cambios pequeños, en la rama `modulo/<clave>`, nunca en `main`; un PR por ronda.
3. Reutiliza el kit, `shared` y `lib/` antes de crear algo.
4. Al terminar: `npm run verificar` sin errores; capturas de lo visual a Carlos antes de cerrar.
5. Cuenta qué cambiaste, qué comprobaste y qué queda pendiente.
6. Si el cambio contradice algo de `docs/`, actualiza el documento en el mismo PR.

## Nunca
- Inventar requisitos: si falta algo, pregunta.
- Dependencias nuevas sin preguntar; tocar archivos ajenos a la tarea.
- Secretos, `.env`, SQL con datos o datos de pacientes en el repo.
- Borrar datos o migraciones sin permiso; el MySQL viejo solo se lee.
- Leer, comparar o portar el CRM PHP (`carcopilator`).

## Órdenes del proyecto
- Arrancar: `npm ci && npm run dev` (API + web; PostgreSQL local con datos ficticios, `docs/traspaso.md` §5)
- Pruebas: `npm run probar` · `npm run e2e`
- Todo lo del CI: `npm run verificar` · Compilar: `npm run build`
