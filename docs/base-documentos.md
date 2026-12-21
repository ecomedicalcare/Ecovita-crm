# Los 14 documentos de base de Ecognia: análisis y qué falta reforzar

> Pedido de Carlos (20-dic-2026): revisar la guía «Los 8 documentos antes de hacer vibe coding» (más los 6 de «si el
> proyecto crece»), validar si Ecognia ya los tiene y crear los que falten. Se crearon desde lo que ya existe en el repo
> (código, `CLAUDE.md`, traspaso, planes y fichas), sin inventar reglas nuevas.

## 1. Resultado de la validación

Ninguno existía con el nombre de la guía, pero **el contenido de casi todos ya estaba escrito, repartido** en 94
documentos y en la skill de arquitectura. Ahora cada uno tiene su puerta de entrada con el nombre estándar, que apunta a
la fuente detallada.

| # | Documento | ¿Existía? | Dónde estaba antes | Nivel hoy |
|---|---|---|---|---|
| 01 | `docs/PRD.md` | Repartido | `traspaso.md` §1, `modulos/README.md`, fichas | Medio: faltan métricas con cifra |
| 02 | `docs/DESIGN_SYSTEM.md` | Sí, en 4 archivos | `sistema-ecognia`, `marca-ecognia`, `reglas-espaciado`, kit | Alto; deuda de CSS viejo |
| 03 | `docs/ARCHITECTURE.md` | Sí | skill `ecognia-arquitectura`, `traspaso.md` §2 | Alto; README desactualizado |
| 04 | `docs/DATABASE.md` | Sí | `postgres/plan.md`, `postgres/inventario.md`, `sql/pg` | Alto; inventario sin actualizar |
| 05 | `docs/SECURITY.md` | Sí | `seguridad.md`, planes de seguridad | Alto; `npm audit` no bloquea |
| 06 | `docs/CODE_STYLE.md` | Repartido | `CLAUDE.md`, skill | Medio: Prettier parcial |
| 07 | `docs/TESTING.md` | Sí | `plan-pruebas.md`, CI | Alto; faltan e2e de 5 módulos |
| 08 | `AGENTS.md` (raíz) | No (solo `CLAUDE.md`) | `CLAUDE.md` | Nuevo, resumen de una página |
| 09 | `docs/UX_FLOWS.md` | Repartido | `plan-flujo-clinico`, `plan-auditoria-flujos`, e2e | Medio |
| 10 | `docs/API.md` | No | código (168 rutas), `lib/http.ts` | Medio: falta catálogo generado |
| 11 | `docs/DECISIONS.md` | Repartido | `CLAUDE.md`, traspaso, fichas | Nuevo, 15 decisiones |
| 12 | `docs/ROADMAP.md` | Repartido | `planes.md`, traspaso §6 | Medio: sin fechas |
| 13 | `docs/DEPLOYMENT.md` | Sí | `despliegue-smarterasp.md`, README | Medio: sin staging ni vuelta atrás probada |
| 14 | `docs/CHANGELOG.md` | No | historial de git, traspaso | Nuevo, desde el 13-dic |

**Ecognia está por encima de lo que pide la guía** en reglas, agentes revisores, CI y seguridad. Su punto débil es el
contrario: **demasiados documentos** (94 en `docs/`, traspaso de 1 400+ líneas), con reglas repetidas en varios sitios.
La guía advierte justo eso: «un documento viejo confunde a la IA tanto como no tener ninguno».

## 2. Qué falta por reforzar (en orden de importancia)

| Prioridad | Qué | Documento | Propuesta |
|---|---|---|---|
| Alta | `README.md` desactualizado (Sequelize, `admin_users`, 2FA «pendiente») | ARCHITECTURE | Reescribirlo con la foto real |
| Alta | `despliegue-smarterasp.md` dice `feature/initialize`; el despliegue real es `main` | DEPLOYMENT | Corregir la línea |
| Alta | ≈ 8 050 líneas de CSS viejo, 331 `style={{}}` y 266 colores fijos | DESIGN_SYSTEM | Rondas twm-* (ya aprobadas) |
| Alta | Sin e2e en Configuración, Médico-legales, Evaluaciones, Inventario y Tesorería | TESTING | Sumar su recorrido antes de su twm-* |
| Media | `npm audit` solo informativo | SECURITY | Decidir si «high» deja el PR en rojo |
| Media | Sin procedimiento de retención y supresión de datos personales | SECURITY, DATABASE | Escribirlo con `asesor-legal` |
| Media | Sin staging ni vuelta atrás de migraciones ensayada | DEPLOYMENT | Ensayar respaldo → restaurar antes de lim-2 |
| Media | Catálogo de rutas de la API a mano | API | Script que lo genere desde `revisar-rutas` |
| Media | `postgres/inventario.md` sin las tablas nuevas | DATABASE | Generarlo de las migraciones |
| Media | Sin métricas de negocio con cifra | PRD | Proponer 3–5 a Carlos |
| Baja | Prettier solo en 3 carpetas; API con `next lint` | CODE_STYLE | Ampliar por módulo en cada twm-* |
| Baja | Sin cobertura de pruebas medida | TESTING | `vitest --coverage` como informe |
| Baja | Sin fechas en la hoja de ruta; «map-*» con dos sentidos | ROADMAP | Trimestres y renombrar uno |
| Baja | Sin números de versión | CHANGELOG | Numerar al lanzar el SaaS |
| Baja | Reglas de diseño repetidas en varios archivos | DESIGN_SYSTEM | Cada regla en un solo sitio |

## 3. Lista de la guía (parte 5) aplicada a Ecognia

- [x] Sé explicar la app en una frase (`PRD.md`).
- [x] Sé qué NO va a hacer la versión actual (`PRD.md`, `ROADMAP.md` «No se hará»).
- [x] Colores, letras y botones decididos (`DESIGN_SYSTEM.md`, kit, `/kit`).
- [x] Tecnología y porqué (`ARCHITECTURE.md`, `DECISIONS.md`).
- [x] Tablas escritas (132 migraciones, `DATABASE.md`).
- [x] Quién puede ver y cambiar cada cosa (`SECURITY.md`, permisos `puede_*`).
- [x] Recorridos que no pueden fallar (`TESTING.md`, `UX_FLOWS.md`, 25 e2e en el CI).
- [x] `AGENTS.md` dice cómo trabajar y lo que no se hace nunca.
- [~] `CLAUDE.md` con la línea `@AGENTS.md`: **no se agregó** a propósito. En Ecognia `CLAUDE.md` es la fuente de las
  reglas y `AGENTS.md` su resumen para otros agentes; agregar la línea haría que Claude Code lea las reglas dos veces
  (más tokens). Si Carlos prefiere la forma de la guía, se invierte: las reglas pasan a `AGENTS.md` y `CLAUDE.md` queda
  con `@AGENTS.md` y lo propio de Claude Code.

## 4. Cómo se mantienen
Al cerrar cada ronda, además del traspaso: la entrada del día en `CHANGELOG.md`, la decisión nueva en
`DECISIONS.md` y, si cambió algo de base (tabla, ruta, regla), el documento que corresponda en el mismo PR.
