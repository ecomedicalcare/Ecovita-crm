# Estándar · Valoración de cada módulo frente a un CRM moderno (STD)

Lo usa `auditor-estandar-modulo`, y también la auditoría final (`docs/plan-auditoria-final.md` §E). Cada criterio vale
**2** (cumple), **1** (en parte) o **0** (no cumple); «no aplica» no puntúa. Nota del módulo = puntos / máximo × 100.
**Menos de 70: fuera del estándar del CRM** · 70 a 89: cerca · 90 o más: cumple.

1. **Referentes:** Linear, Attio, HubSpot, Notion y Twenty (patrones), Atomic CRM, Medplum, Cal.com y Plane (código
   abierto en React), y los kits shadcn/ui, Radix y Tremor. Detalle en `referentes.md`.
2. **Criterios:**
   | # | Criterio | Cómo se comprueba | Agente a fondo |
   |---|---|---|---|
   | 1 | Precarga | Código y datos se precargan al pasar o enfocar el enlace; caché `useConsulta` | PRE |
   | 2 | Carga sin saltos | Esqueleto con la forma del contenido; CLS menor a 0.1; sin pantalla en blanco | SKE / EST |
   | 3 | Respuesta inmediata | Cambio visible en menos de 100 ms (optimista) o botón ocupado en lo que toca dinero | PRE |
   | 4 | Teclado | Ctrl+K encuentra registros del módulo; atajos; foco visible; Esc cierra | NAV / A11 |
   | 5 | Listas grandes | Paginación del kit o scroll que no se traba con 5,000 filas ficticias | TAB / REN |
   | 6 | Ficha del registro | Panel lateral o página con encabezado, edición en línea y línea de tiempo | CRM |
   | 7 | Vistas | Filtros, orden y columnas en la URL y guardados por usuario | NAV / CRM |
   | 8 | Sin conexión | Última foto con su hora; acciones avisan | PRE / EST |
   | 9 | Errores con salida | Mensaje claro con «Reintentar»; no se pierde lo escrito | EST / FRM |
   | 10 | Celular | 240 a 1440 px sin cortes; objetivos de 44 px; nada que dependa del hover | RES |
   | 11 | Accesibilidad | WCAG 2.2 AA en claro y oscuro (axe sin fallos graves) | A11 |
   | 12 | Rendimiento | JS y CSS del módulo dentro del presupuesto; LCP menor a 2.5 s | REN |
   | 13 | Homogeneidad | 80 % o más de piezas iguales al kit; marco igual | HOM / MAR |
   | 14 | Limpieza visual | Dentro de los topes de `carga-visual.md`; color de campos y estados correcto | VIS |
3. **Entrega:** la tabla módulo × criterio, la nota de cada módulo y la lista de los que quedan «fuera del estándar», de
   peor a mejor.
