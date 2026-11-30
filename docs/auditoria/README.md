# Auditoría con agentes de IA

Hay dos sistemas que conviven:
- los auditores por etapa (`docs/plan-auditoria-agentes.md`), con informes sueltos en esta carpeta;
- el sistema **«CRM moderno y limpio»** (`docs/plan-auditores-crm-moderno.md`), con estándares, formato único, puntaje y
  orquestador.

Todos los agentes viven en `.claude/agents/` y los comandos en `.claude/commands/`. Vienen con el repo, así que **están en
cada conversación nueva** sin instalar nada. Solo **leen y reportan**: corregir es `/corregir <ID>`, y en lo ya migrado,
solo lo que Carlos apruebe.

## Con un solo comando
```bash
npm run build && npm run auditoria:levantar && npm run auditoria:capturas -- contactos
```
1. `npm run build`: la API y la web compiladas.
2. `npm run auditoria:levantar` (`tools/auditoria/levantar.sh`) hace tres cosas:
   - recrea la base PostgreSQL `e2e` con **datos ficticios** (`e2e/preparar-base.sh`); con `SIN_BASE=1` la conserva;
   - levanta la API en el puerto 4000 y la web en el 5173;
   - siembra datos de muestra (`tools/auditoria/sembrar-demo.mjs`).
   Necesita PostgreSQL local (`service postgresql start`, rol `eco` con clave `eco`).
3. `npm run auditoria:capturas -- <ruta…>` (`tools/auditoria/capturas.cjs`) captura cada ruta en 360, 768, 1024, 1366 y
   1920 px, en claro y oscuro, y en cuatro estados (normal, cargando, vacío y error). Deja las capturas y `capturas.json`
   con las métricas en `$TMPDIR/ecognia-capturas`, o en `SALIDA`. Con `AXE=1` suma axe-core.
   - Para recortar: `ANCHOS=360,1366 TEMAS=oscuro ESTADOS=normal,error`.
   - Las capturas **no se suben** al repo.
4. `npm run auditoria:apagar` apaga la API y la web. Solo apaga lo que levantó el script, por los PID que guarda en
   `$TMPDIR/ecognia-auditoria/`.

**Dentro de un chat de Claude Code:** la herramienta de comandos espera a todos los procesos que se lanzaron, así que el
script se lanza en segundo plano y se espera su «✓»:
```bash
setsid bash tools/auditoria/levantar.sh > /tmp/levantar.log 2>&1 < /dev/null &
until grep -q "Ecognia en\|✗" /tmp/levantar.log; do sleep 2; done; tail -3 /tmp/levantar.log
```

Otras herramientas:
- `npm run auditar-kit`: revisión estática del kit;
- `tools/qa-responsive.cjs` y `tools/qa-saltos.cjs`: responsive fino y saltos;
- `npx lighthouse http://localhost:5173/<ruta>`: Web Vitals;
- el visualizador del bundle: ver `auditor-rendimiento`.

## Carpetas
| Ruta | Qué hay |
|---|---|
| `DESCUBRIMIENTO.md` | Pila, rutas, datos, kit, tokens, responsive, oscuro, gráficas y herramientas (Fase 0) |
| `estandares/_formato.md` | Formato único de hallazgos, áreas, severidad, esfuerzo y puntaje |
| `estandares/<área>.md` | La regla que cita cada hallazgo |
| `informes/AAAA-MM-DD.md` + `informes/latest.json` | Informe del orquestador y la base para comparar la próxima vez |

## Comandos
- `/auditar [ruta…]`: el orquestador completo; por defecto, `contactos`.
- `/auditar-area <agente> [ruta…]`: un solo auditor.
- `/corregir <ID>`: aplica un hallazgo aprobado por Carlos en una rama nueva y vuelve a correr su auditor.
