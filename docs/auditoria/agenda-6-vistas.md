# ag-6 · Vistas, sala de espera, TV y rendimiento con 2,000 citas ficticias (27-nov-2026)

Ronda ag-6 de `docs/plan-auditoria-agenda.md`. Base de desarrollo con **2,000 citas ficticias** en febrero de 2027
(≈71 por día, 2 médicos, todos los estados). Medido con Playwright (Chromium) a 1280 y 375 px.

## Servidor (`/api/agenda/*`)
| Consulta | Tiempo (en caliente) |
|---|---|
| Eventos del mes (2,000 citas) | 0.10–0.13 s |
| Semana / Día | 0.06 / 0.04 s |
| Resumen del mes | 0.07 s |
| Disponibilidad / primer hueco | 0.04 / 0.06 s |

La respuesta del mes pesa 2.4 MB sin comprimir (≈1,300 bytes por cita); en producción Next la sirve con gzip
(`compress` viene encendido en el servidor standalone). Sin hallazgos.

## Navegador: cambiar de vista con 71 citas por día
| Vista | Antes | Después |
|---|---|---|
| Día | 0.38 s, sin tareas largas | igual |
| Semana | 0.50 s, sin tareas largas | igual |
| Mes | 0.51 s, sin tareas largas | igual |
| **Lista (mes completo)** | **1.76 s, tarea larga de 960 ms, 23,453 nodos** | **0.50–0.55 s, máx. 105 ms, 2,905 nodos** |
| Médicos | 1.3 s, tarea larga de ~500 ms | igual (ver V2) |

Ninguna vista ensancha la página a 375 px.

## Arreglos (ag-6)
- **V1 · Lista paginada:** se pinta de 100 en 100 con la paginación del kit dentro de la lista; el conteo de cada día sigue
  siendo el total; imprimir la lista, los totales y los filtros siguen usando todas las citas filtradas.
- **`porDia` y el recibo de cierre** agrupaban copiando la lista del día en cada cita (costo cuadrático): ahora agregan.

## Observaciones (sin cambio)
- **V2 · Médicos:** con 71 citas en un solo día queda una tarea de ~0.5 s. Es 20 veces un día normal; se revisa si una
  clínica real lo nota.
- Sala de espera y TV: con 71 citas hoy cargan sin tareas largas (la TV pide solo las de hoy y se refresca cada 20 s).
