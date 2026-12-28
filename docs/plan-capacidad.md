# Plan de capacidad: Ecognia con 1.000 usuarios · 27-dic-2026

Pedido por Carlos el 27-dic («hagas la prueba y me crees un plan para solucionarlo»), después de la auditoría de
velocidad (`docs/auditoria/informes/2026-12-27-modales-velocidad-seguridad.md`). Propuesta: se construye por fases con
la aprobación permanente; lo que cambia el hospedaje o cuesta dinero espera la decisión de Carlos.

## 1. La prueba

- **Herramienta:** `tools/carga/usuarios.mjs` (solo localhost, datos ficticios). Cada usuario virtual abre una pantalla
  al azar (Agenda ×2, Pacientes ×2, Inicio, buscar paciente), espera entre 0,5 y 1,5 veces la pausa y repite. La Agenda
  son 8 peticiones (2 desde cap-2; `ANTES=1` repite las 8); Pacientes e Inicio, 4; buscar, 1. Volumen ficticio:
  `psql -f tools/carga/sembrar.sql` sobre la base de `e2e/preparar-base.sh`.
- **Escenarios:** «trabajo normal» (una pantalla cada ~15 s por persona), «las 8:00» (300 personas trabajando y 100
  logins en un minuto) y «extremo» (1.000 personas tocando sin parar, cada 0,2 s).
- **Máquina:** 4 núcleos compartidos con el generador de carga y PostgreSQL, sin GPU. Las cifras absolutas no son las de
  SmarterASP; valen la comparación antes/después y dónde se rompe.
- **Antes:** `main` del 27-dic. **Después:** la tanda S1 (PR 622: bcrypt en hilos aparte, pool de 10 conexiones, tope
  de 30 s por consulta).

## 2. Resultados (tiempo de una pantalla completa, en ms)

| Escenario | Antes p50 | Antes p95 | Después p50 | Después p95 | Pantallas > 5 s (antes → después) |
|---|---|---|---|---|---|
| 200 personas, trabajo normal | 26 | 73 | — | — | 0 |
| 500 personas, trabajo normal | 25–34 | 111–134 | 23–30 | 112–135 | 0 → 0 |
| **1.000 personas, trabajo normal** | 167–238 | **3.212–7.121** | 68–70 | **1.157–2.002** | **202 → 0** |
| **Las 8:00** (300 + 100 logins) | 171–197 | **1.799–2.302** | 17–25 | **47–60** | 0 → 0 |
| Login durante las 8:00 | 958 | 2.661 | 323 | 373 | — |
| Extremo: 1.000 sin parar | 8.143–17.071 | 14.564–25.428 | 8.876–18.067 | 16.186–27.080 | 2.331 → 2.350 |

Errores: 0 en todos salvo el extremo después (7 de 2.643, tiempo agotado a 30 s).

**Qué dicen:**
1. **La S1 arregló la hora pico de entrada.** Antes, 100 logins en un minuto llevaban las pantallas de los demás a 2,3 s;
   ahora se quedan en 60 ms, y el login tarda 0,3 s.
2. **1.000 personas trabajando normal ya aguantan**, pero con esperas de 1 a 2 s en el 5 % de las pantallas. La meta es
   menos de 0,5 s.
3. **El tope es la CPU de un solo proceso de Node.** En el extremo, antes y después dan lo mismo (~75–85 pantallas por
   segundo): más conexiones a la base no ayudan si un solo proceso hace todo el trabajo. En SmarterASP, iisnode corre
   **un solo proceso** por defecto (`nodeProcessCountPerApplication` no está puesto), así que usa un solo núcleo.
4. 1.000 *cuentas* no son 1.000 personas tocando a la vez. Una clínica con 1.000 cuentas suele tener 50–150 personas
   activas al mismo tiempo; ese caso ya va holgado.

## 3. Metas

| Escenario | Meta |
|---|---|
| 1.000 personas, trabajo normal | p95 < 500 ms, 0 errores, 0 pantallas > 5 s |
| Las 8:00 (300 + 100 logins/min) | p95 < 200 ms; login p95 < 1 s |
| Extremo (1.000 sin parar) | Sin errores ni caída: puede ir lento, pero nunca se cae ni pierde datos |

## 4. Fases

### cap-0 · Hecho en la tanda S1 (PR 622)
bcrypt en hilos aparte (LAT-001), pool de 10 conexiones (LAT-002), tope de 30 s por consulta (LAT-003), Inventario sin
escribir al leer (LAT-009).

### Resultado de cap-1 y cap-2 (28-dic-2026)

Misma máquina (4 núcleos compartidos), ahora con volumen: **20.000 pacientes, 10.000 historias y 200 citas por día**
ficticios (`tools/carga/sembrar.sql`). Antes = `main` con la S1 (PR 622); después = cap-1 + cap-2. Tiempo de una pantalla
completa en ms, dos corridas por escenario.

| Escenario | Antes p95 por pantalla | Después p95 (todas) | Después p95 por pantalla | > 5 s (antes → después) |
|---|---|---|---|---|
| **1.000 personas, trabajo normal** | Agenda 2.042–3.507 · Pacientes 4.797–7.572 · Inicio 2.551–4.100 · Buscar 415–811 | **84–121** | Agenda 71–73 · Pacientes 181–336 · Inicio 85–126 · Buscar 48–55 | **46–266 → 0** |
| Las 8:00 (300 + 100 logins) | — | **42** | Agenda 27 · Pacientes 84; login p95 328 | 0 |
| Extremo (1.000 sin parar, 30 s) | ~75–85 pantallas/s | 125 pantallas/s | p50 4,6 s; 255 de 4.220 pasaron de 30 s | — |

**Meta de 1.000 personas trabajando normal (p95 < 500 ms, 0 errores, 0 pantallas > 5 s): cumplida.** El extremo sigue
siendo cosa de cap-3 (más núcleos) y cap-4 (responder «muy ocupado» antes de los 30 s): con un solo proceso de Node rinde
un 50 % más que antes, pero sin tope de espera algunas peticiones pasan de 30 s.

Qué se hizo (y qué no):
- **cap-1:** `Server-Timing` en toda ruta con `conAuth` (`lib/medicion.ts`: auth, suma del tiempo en la base con el número
  de consultas, total) y resumen por ruta en `/api/health` con detalle (servidor o `X-Cron-Key`: p50, p95, lentas y el
  pool). `[lenta]` a partir de 500 ms, con su desglose, como mucho 30 líneas por minuto. **JSON comprimido** en el servidor
  propio (`tools/iisnode-server.js`; la Agenda de un día pasó de 209 KB a 6 KB): Next quitaba el `Content-Encoding` de
  las rutas y no comprimía con servidor propio. **Token de 5.031 a 280 bytes** (sin la lista de permisos).
- **cap-2:** `GET /api/agenda/pantalla` (8 peticiones → 2; la web reparte cada parte en su clave con `sembrar`),
  conteos de Pacientes en una consulta con `FILTER` y alertas de la página en una (15 consultas en serie → 3), caché corta
  (`lib/cacheCorta.ts`: catálogo de la Agenda, conteos, estadísticas y opciones de Pacientes, médicos de Historia; se
  borra con cualquier escritura), sesión en una consulta (LAT-015), índice trigram del expediente (migración 171).
  Después de guardar: mover una cita, «Llegó», «En atención» y marcar una tarea se ven al instante y vuelven si el
  servidor dice que no; la Agenda ya no vuelve a pedir sus catálogos tras cada acción.
- **No se hizo LAT-013** (`LATERAL … LIMIT 1` para la historia): medido con 20.000 pacientes, el conteo pasaba de 11 ms a
  134 ms. Se queda la tabla agrupada.

### cap-1 · Medir y comprimir (talla S, sin cambiar nada visible) · hecho 28-dic
- **Server-Timing en todas las rutas** (LAT-014): `auth`, `pool`, `db` (número y ms) y `total` en `conAuth`; umbral de
  «lenta» a ~300 ms. Así se ve en producción lo que hoy solo se ve en local.
- **Comprimir el JSON** (LAT-006/REN-306): gzip o br en el servidor propio para `application/json` > 1 KB, o
  `urlCompression doDynamicCompression` en IIS. Primero confirmar con `curl --compressed` si IIS ya lo hace.
- **Token corto** (SEG-L-017/REN-309): el JWT sin la lista de 142 permisos (5 KB menos en cada petición).
- **Prueba de carga en el CI** (pendiente; no bloquea al principio): `tools/carga/usuarios.mjs 300 30 15 50` contra el entorno e2e,
  guardando p50/p95; avisa si empeora más de un 30 %.

### cap-2 · Menos trabajo por pantalla (talla M) · hecho 28-dic, salvo LAT-013 (medido: empeora)
- **Agenda en una sola petición** (LAT-005): `GET /api/agenda/pantalla` que junte las 8 lecturas en paralelo dentro del
  servidor. De 10 peticiones a 1–2: menos autenticación, menos turnos de la base y menos trabajo de Next.
- **Conteos de Pacientes en una consulta** (LAT-004/REN-307): `count(*) FILTER` con uniones (99 ms frente a 438 con
  60.000 pacientes), sin recontar al cambiar de página; página con `LATERAL … LIMIT 1` (LAT-013); índice trigram del
  expediente (LAT-012).
- **Caché corta de catálogos** (LAT-011): médicos, opciones de la Agenda y de Pacientes, 60 s por proceso, que se borra
  al editar.
- **Sesión en una sola consulta** (LAT-015) y una sola petición en vuelo por usuario.
- **Después de guardar, actualizar solo la fila** (LAT-018) en vez de volver a pedir toda la pantalla; optimista solo en
  lo reversible (mover cita, completar tarea, «llegó»), nunca en cobros, e-CF ni lo clínico.
- **Medir otra vez:** la meta de 1.000 personas (p95 < 500 ms) debería cumplirse aquí en la máquina de prueba.

### cap-3 · Usar todos los núcleos (talla M; decide Carlos)
- **Opción A, en SmarterASP:** `nodeProcessCountPerApplication="0"` (un proceso por núcleo) en `web.config`. Antes hay
  que hacer que las cachés por proceso no rompan nada: la caché de sesión de 10 s (`estado.ts`, SEG-L-020) y `enCache`
  deben aceptar hasta 10 s de diferencia o pasar a la base. Hay que preguntar a SmarterASP cuántos núcleos y conexiones
  de PgBouncer da el plan.
- **Opción B, servidor propio** (como el del visor PACS, Hetzner): Node en modo clúster detrás de Caddy, PostgreSQL con
  PgBouncer en la misma red, y la web estática servida por Caddy con compresión. Más control y capacidad; cuesta un
  servidor mensual y su mantenimiento.
- **Recomendación:** A primero (sin costo) y medir; B solo si A no llega a la meta.

### cap-4 · Que nunca se caiga (talla M)
- **Fila de espera con límite:** si hay más de N peticiones esperando la base, responder 503 «Ecognia está muy ocupado,
  reintenta en unos segundos» con `Retry-After`, en vez de dejar que todo pase de 30 s.
- **La web reintenta sola** las lecturas con 503 (con espera creciente) y nunca repite una escritura sin la misma llave
  de idempotencia.
- **Aviso al administrador** cuando el p95 pase de 1 s durante 5 minutos (ya existe `lib/alerta.ts`).

## 5. Orden y cierre

cap-1 → cap-2 → (decisión de Carlos) cap-3 → cap-4. Cada fase cierra con la misma prueba de la §1 y su tabla
antes/después en este archivo. La web (CSS que hace lento cada toque, celular modesto) va aparte, en las tandas de la
auditoría (REN-301, REN-303) y las rondas `twm-*`.

## 6. Para confirmar en producción (no se puede desde aquí)

Cuántos núcleos y memoria da SmarterASP, cuántos procesos corre iisnode, el `default_pool_size` de PgBouncer, si IIS
comprime el JSON y el p95 real con Server-Timing (cap-1).
