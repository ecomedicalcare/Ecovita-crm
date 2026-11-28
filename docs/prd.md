# PRD · Ecognia (CRM ECOMEDICC migrado)

> PRD = **qué** y **por qué**. El cómo está en [`arquitectura.md`](arquitectura.md). Dueño y quien aprueba todo: **Carlos**.
> Lo marcado con ❓ no está escrito en ningún otro documento: confírmalo con Carlos y bórrale la marca.

## Producto
**Ecognia** es el CRM de **ECOMEDICC**, una clínica en República Dominicana. Es la migración, módulo por módulo, del CRM
actual en **PHP + MySQL** (repo `ecomedicalcare/carcopilator`) a una app moderna en **React + TypeScript + PostgreSQL**.
Los dos conviven hasta el **corte**; el PHP se apaga cuando cada módulo pasa su paridad.

## Problema
- El CRM PHP crece sin una base ordenada: archivos enormes, 140 columnas de permisos, 11 tablas de papelera, sin llaves
  foráneas suficientes (98), estilos sueltos y entrega a mano por zip/FTP.
- Cada cambio cuesta más que el anterior y es difícil auditarlo (seguridad, impresos, flujo del dinero).

## Usuarios ❓
Personal de la clínica, cada quien con sus permisos `puede_*` (iguales al PHP; `superadmin` = todos):
recepción · médicos · caja y facturación · contabilidad · administrador · superadmin (dueño). Además, **personas sin
cuenta** que usan enlaces públicos con token: validación de QR (reporte de salud, informe PACS), reservas web y modo TV
del dashboard. Pacientes con portal ❓ (confirmar si entra en alcance).

## Objetivo
Que **todo lo que hace hoy el CRM PHP** lo haga Ecognia, con el mismo comportamiento y mejor: más ordenado, seguro,
rápido, responsive y mantenible. **Se preservan todas las funciones; solo cambian el estilo y el orden de cada acción.**
Los errores del PHP no se replican: se corrigen y se anotan en la ficha del módulo.

## MVP = paridad por módulo
Aquí el MVP no es «lo mínimo», es **un módulo completo**. Condición obligatoria: no se avanza al siguiente hasta que el
actual esté migrado entero (estilo, botones, JS, impresos al tamaño de papel configurado, exportaciones, correos; ningún
botón abre el CRM). Checklist de «migrado»: [`flujo-migracion.md`](flujo-migracion.md) §8.

## Alcance (dentro)
Acceso y permisos · Pacientes · Médicos · Historia clínica · Agenda y Tareas · Evaluación médica · Notas de evolución ·
Certificados · Recetas, órdenes y referimientos · Vademécum · Médico-legales · Reporte de salud · Empresas (salud
ocupacional) · PACS · Ítems · Inventario · Finanzas (ventas con e-CF/DGII, compras, caja, tesorería, contabilidad, nómina,
reportes) · POS · Configuraciones · Papelera y bitácora · Dashboard. Estado real de cada uno:
[`modulos/README.md`](modulos/README.md).

## Fuera de alcance por ahora (van «al final», según Carlos)
- **Eco IA** (asistente, Recepcionista IA por WhatsApp, modo Jarvis): [`plan-asistente-ia.md`](plan-asistente-ia.md).
- **Communication Hub**: [`plan-communication-hub.md`](plan-communication-hub.md).
- **Escritorio sin internet** (Mac/Windows, sincronización): [`plan-escritorio-offline.md`](plan-escritorio-offline.md).
- Revisión UI/UX clínica de lo ya migrado: [`plan-revision-uiux-clinica.md`](plan-revision-uiux-clinica.md).
- No se cambia el negocio del CRM: Facturación **no se migra, se rehace** como Ventas con e-CF
  ([`plan-modulos-nuevos.md`](plan-modulos-nuevos.md)).

## Reglas de producto que no se negocian (de CLAUDE.md)
1. **Permisos iguales al PHP**, por ruta y por acción.
2. **Diseño unificado**: un solo kit; solo cambia el acento. Todo se adapta a Personalizar, claro/oscuro, 240–1440 px.
3. **Seguridad** según [`seguridad.md`](seguridad.md): archivos clínicos y firmas nunca públicos; exportaciones en bitácora.
4. **Nada de datos reales de pacientes** en el repo ni en pruebas (base ficticia).
5. **Máximo 300 líneas por archivo.**

## Criterios de éxito
Un módulo es un éxito cuando:
1. Toda su lista de paridad (`docs/modulos/<clave>.md`) está marcada y probada contra el PHP.
2. `npm run verificar` pasa y el PR queda en verde.
3. La auditoría por agentes ([`plan-auditoria-agentes.md`](plan-auditoria-agentes.md)) no deja hallazgos abiertos.
4. **Carlos lo valida** en `medicrm.ecomedicc.do`.

El proyecto es un éxito cuando el CRM PHP se puede apagar: todos los módulos migrados, la última copia de datos hecha y
Ecognia en `db_ab9605_ecognia` ([`postgres/plan.md`](postgres/plan.md) · «Corte»).

## Riesgos conocidos
- El PHP **sigue cambiando** mientras se migra → antes de cada ronda: `git pull` en carcopilator y volver a correr
  `tools/extraer-*.mjs`.
- Un chat largo gasta mucho (se relee entero): un chat nuevo por ronda ([`traspaso.md`](traspaso.md) §4.3).
- Cumplimiento legal dominicano: [`plan-soporte-legal.md`](plan-soporte-legal.md).
