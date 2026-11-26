# Plan: auditoría de todo el CRM con agentes de IA (por etapas)

> Pedido de Carlos (26-nov-2026): agentes que auditen todo Ecognia, de lo más simple a lo más complejo, paso a paso, **mientras
> sigue la migración**. Los agentes están en `.claude/agents/` (auditor-*). Solo leen y miden: los arreglos los aplica la sesión
> principal y, en lo ya migrado, **primero se le muestran a Carlos** (regla de CLAUDE.md). Siempre con datos ficticios.

## Cómo se trabaja
- Cada etapa se corre **por módulo** (Agenda, Pacientes, Historia, Médicos, Documentos médicos, PACS, Inventario, Ítems, Tareas,
  Empresas, Configuraciones, Finanzas…) con el agente indicado, varios a la vez si no se pisan.
- Resultado de cada etapa: `docs/auditoria/etapa-N-<tema>.md` con la tabla de hallazgos (severidad, evidencia, arreglo) y su
  estado (pendiente / mostrado a Carlos / aprobado / arreglado).
- Los arreglos van en rondas cortas con su PR (`npm run verificar` en verde), sin frenar la migración: una ronda de migración,
  una de arreglos de auditoría, según lo que Carlos priorice.
- Lo que encuentre una etapa y toque a otra (p. ej. un permiso mal puesto visto en UI) se anota en la etapa que corresponde.

## Etapas
| Etapa | Qué se audita | Agente(s) | Herramientas |
|---|---|---|---|
| 0 | Inventario: módulos migrados, rutas, permisos, tablas, piezas del kit; mapa de qué auditar | Explore + auditor-paridad | `docs/modulos/README.md`, `MAPA-CRM.md` |
| 1 | Lo simple: límite de líneas, tipos, textos y ortografía, enlaces rotos, consola sin errores, código muerto | auditor-codigo | `limite-lineas`, `tsc`, Playwright |
| 2 | Paridad con el PHP: funciones, botones, impresos, exportaciones y correos que falten o abran el CRM | auditor-paridad | carcopilator, fichas de módulo |
| 3 | Interfaz y accesibilidad: kit, responsive 240–1440, claro/oscuro, nada cortado, teclado, contraste | auditor-ui + auditor-accesibilidad | `auditar-kit`, `qa-responsive.cjs`, Impeccable |
| 4 | Seguridad: permisos por ruta y acción, IDOR, inyección, XSS, CSP, archivos clínicos, bitácora, secretos | auditor-seguridad | `revisar-rutas`, `probar-inyeccion`, skills strix |
| 5 | Datos: PostgreSQL según su plan, `deleted_at`, índices, montos, integridad de la copia | auditor-datos | `psql`, `EXPLAIN` |
| 6 | Rendimiento y carga: los 6 fallos, peso, consultas lentas, prueba con 20–50 usuarios | auditor-rendimiento | `presupuesto-peso`, autocannon/k6 |
| 7 | Finanzas y DGII: ITBIS, NCF, e-CF, asientos cuadrados, caja, reportes fiscales | auditor-finanzas | simulador DGII, XSD |
| 8 | Flujos de punta a punta: lo que hace cada rol en un día de clínica | auditor-pruebas | Playwright |
| 9 | Final: los 15 puntos de `docs/plan-auditoria-final.md` + Strix sobre una copia de prueba | todos + Strix | informe para Carlos |

## Orden sugerido
1. Etapas 0 y 1 de todo el CRM (rápidas, sacan lo evidente).
2. Etapas 2–4 módulo por módulo, empezando por los de más uso: Agenda, Pacientes, Historia clínica, Ventas/Caja.
3. Etapas 5–8 por áreas.
4. Etapa 9 al terminar la migración (antes de Eco IA), como ya dice CLAUDE.md.
