# Índice maestro de la documentación

Mapa de **dónde vive cada cosa**. Sigue el esquema de la guía de «vibe coding» (PRD → arquitectura → diseño → reglas →
tareas → decisiones → memoria → pruebas → seguridad), pero **sin duplicar**: lo que ya existía se enlaza, y solo se
crearon los documentos que faltaban. Si algo cambia, se edita en su archivo único, no aquí.

| Pregunta | Documento de la guía | Dónde está en Ecognia | Estado |
|---|---|---|---|
| ¿Qué construimos y por qué? | `PRD.md` | [`prd.md`](prd.md) | **Nuevo** |
| ¿Cómo está construido? | `ARQUITECTURA.md` | [`arquitectura.md`](arquitectura.md) | **Nuevo** |
| ¿Cómo debe verse? | `DISEÑO.md` | [`flujo-migracion.md`](flujo-migracion.md) §1b–1i · `/kit` · `docs/guia-diseno-modulos.md` del repo `carcopilator` · [`auditoria-kit.md`](auditoria-kit.md) | Existe |
| ¿Cómo debe programar la IA? | `REGLAS.md` | [`../CLAUDE.md`](../CLAUDE.md) (manda) y [`flujo-migracion.md`](flujo-migracion.md) §2 | Existe |
| ¿Qué sigue? | `TAREAS.md` | [`modulos/README.md`](modulos/README.md) (por módulo) y [`planes.md`](planes.md) (por tema) | Existe |
| ¿Por qué se decidió así? | `DECISIONES.md` | [`decisiones.md`](decisiones.md) | **Nuevo** |
| ¿En qué estado está todo? | `MEMORIA.md` | [`memoria.md`](memoria.md) (dónde quedamos) y [`en-curso.md`](en-curso.md) (lo abierto) | Existe |
| ¿Cómo sabemos que funciona? | `PLAN_DE_PRUEBA.md` | [`plan-pruebas.md`](plan-pruebas.md) | **Nuevo** |
| ¿Cómo lo protegemos? | `SEGURIDAD.md` | [`seguridad.md`](seguridad.md) y [`plan-auditoria-final.md`](plan-auditoria-final.md) | Existe |
| ¿Cómo se trabaja cada ronda? | Bucle del profesional | [`ciclo-de-trabajo.md`](ciclo-de-trabajo.md) | **Nuevo** |
| ¿Cómo lo instalo y lo publico? | `README.md`, `.env.example` | [`../README.md`](../README.md), [`despliegue-smarterasp.md`](despliegue-smarterasp.md), `apps/*/.env.example` | Existe |
| ¿Qué hace cada módulo? | — | [`modulos/<clave>.md`](modulos/) (29 fichas de paridad) | Existe |
| ¿Y la base de datos? | — | [`postgres/plan.md`](postgres/plan.md) · [`postgres/inventario.md`](postgres/inventario.md) | Existe |

## Orden de lectura para alguien nuevo (o una IA nueva)
1. [`prd.md`](prd.md): el qué y el por qué (5 min).
2. [`arquitectura.md`](arquitectura.md): el cómo y las reglas de capas (10 min).
3. [`../CLAUDE.md`](../CLAUDE.md): las reglas de Carlos que mandan.
4. [`traspaso.md`](traspaso.md) §4 (arranque), [`memoria.md`](memoria.md) (estado) y [`en-curso.md`](en-curso.md).
5. [`modulos/<clave>.md`](modulos/) y [`planes.md`](planes.md) del tema en que vas a trabajar.

## Quién actualiza qué (para que no se pudra)
| Documento | Se actualiza cuando… |
|---|---|
| `memoria.md` | cierras cada ronda (regla de CLAUDE.md) |
| `en-curso.md` | cada push, y se vacía al cerrar la ronda |
| `modulos/<clave>.md` y `modulos/README.md` | terminas o avanzas un módulo |
| `decisiones.md` | tomas una decisión que no debe reabrirse (se añade un ADR nuevo; nunca se borra uno viejo) |
| `arquitectura.md` | cambia una capa, una carpeta o una regla |
| `plan-pruebas.md` | se agrega o cambia una prueba o una puerta del CI |
| `prd.md` | Carlos cambia el alcance |
