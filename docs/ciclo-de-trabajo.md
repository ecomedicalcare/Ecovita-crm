# Ciclo de trabajo por ronda (adaptado de la guía de vibe coding)

Una **ronda** = una unidad de trabajo cerrada (un módulo o una sección de un módulo, p. ej. `agenda-2`). El detalle de
las reglas está en [`../CLAUDE.md`](../CLAUDE.md) y [`flujo-migracion.md`](flujo-migracion.md) §5; aquí va el bucle y las
plantillas para pedirle cosas a la IA sin que se desvíe.

## El bucle (en este orden, sin saltarse pasos)
```
1 LEER        traspaso §4 + ficha del módulo + MAPA-CRM.md y su código PHP/JS/CSS en carcopilator (`git pull` antes)
2 ENTENDER    qué hace el PHP; qué permisos, tablas, impresos y correos toca; qué errores trae
3 PLAN        lista de paridad en docs/modulos/<clave>.md; si es grande, partir en rondas (-1, -2, -3)
4 IMPLEMENTAR una rebanada vertical: tabla → servicio → ruta → pantalla → impreso; con el kit
5 PROBAR      npm run verificar + recorrido en el navegador + qa-responsive (§ plan-pruebas)
6 REVISAR     agentes auditor-* que apliquen + Impeccable (critique · audit · polish)
7 CORREGIR    solo lo aprobado por Carlos
8 COMMIT/PR   rama de trabajo, commit en español, PR hacia main con auto-merge
9 DOCUMENTAR  ficha del módulo, modulos/README.md, `memoria.md`, vaciar `en-curso.md`, decisiones.md si hubo ADR
```
Luego: chat nuevo para la siguiente ronda ([`traspaso.md`](traspaso.md) §4.3).

## Rebanadas verticales
No se hace «todo el backend y luego toda la interfaz». Cada rebanada recorre el flujo completo y se puede probar sola.
Ejemplo de Pacientes: **alta** (migración + servicio + ruta + formulario) → **lista y búsqueda** → **ficha** → **carnet con
QR** → **ZIP de historia**. Si una rebanada no se puede probar de punta a punta, está mal cortada.

## Plantilla de petición (6 partes)
```
CONTEXTO      Ecognia, módulo <clave>. Lee CLAUDE.md, docs/traspaso.md §4 y docs/modulos/<clave>.md.
TAREA         <una sola cosa concreta, p. ej. «migrar la acción anular_cita con su impreso»>.
ARCHIVOS      PHP de referencia: <ruta en carcopilator>. Destino: apps/api/src/modulos/<clave>/ y apps/web/src/modulos/<clave>/.
RESTRICCIONES Usa el kit; no estilos sueltos. Mismo permiso que el PHP. Máx. 300 líneas por archivo.
              No toques archivos de otros módulos. No repliques los errores del PHP: anótalos en la ficha.
ACEPTACIÓN    <criterios medibles: permisos, validaciones, impreso al papel configurado, 240–1440 px, claro/oscuro>.
PRUEBAS       npm run verificar; recorrido manual; qa-responsive; agente auditor-<x> que aplique.
INFORME       Archivos cambiados · qué se implementó · pruebas corridas · pendientes.
```
Pide **tareas pequeñas**. «Migra Finanzas» es malo; «migra la tabla de cobros de Caja con su permiso y su CSV en
bitácora» es bueno.

## Plantilla para depurar (sin «arréglalo»)
```
ERROR                  <pegar el mensaje o el log>
ESPERADO / REAL        <qué debía pasar / qué pasa>
PASOS PARA REPRODUCIR  1… 2… 3…
RESTRICCIÓN            No cambies el esquema ni otros módulos.
PRIMERO                No modifiques nada. Encuentra la causa raíz y dime: qué falla, por qué, en qué archivo,
                       la solución más simple y cómo la probamos.
DESPUÉS                Aplica solo esa solución; corre las pruebas relevantes; no refactorices lo que no tenga que ver.
```

## Plantilla de revisión
```
Revisa <módulo/PR> contra: docs/modulos/<clave>.md (paridad), arquitectura.md, seguridad.md, plan-pruebas.md
y flujo-migracion.md §1b–1i. Revisa: corrección, permisos, seguridad, errores, accesibilidad, responsive,
rendimiento y duplicación. No modifiques nada: lista los problemas por gravedad y espera mi visto bueno.
```
Para revisar muchas cosas sin llenar el chat, usa los agentes `auditor-*` (su lectura no entra en el contexto).

## Reglas de oro
- **Nunca** trabajar en `main`; **nunca** subir `.env`, claves ni datos de pacientes.
- Lo ya migrado **se le muestra a Carlos antes** de cambiarlo (qué se ve, qué cambiaría y por qué).
- Un chat por ronda; decisiones agrupadas; pocas capturas; lecturas cortas con `grep`/`sed -n`.
- Si el límite de uso corta la sesión, solo sobrevive lo que está en GitHub: commit y push seguidos y «En curso» al día.
