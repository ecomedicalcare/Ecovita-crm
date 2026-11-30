# Estándar · Navegación y arquitectura de la información (NAV)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `navegacion-ia.md §N`.

1. Cada pantalla y cada estado importante (pestaña, filtro, registro abierto) tiene su URL. Recargar o compartir el enlace vuelve al mismo lugar, y «atrás» hace lo esperado.
2. El menú (`menu-ecognia.ts`) muestra solo lo que el rol puede usar. Nada visible da 403 al tocarlo.
3. Migas o título claros: el usuario siempre sabe dónde está. El módulo activo se marca en el menú.
4. Atajos (`Atajos.tsx`, G+letra, «?») documentados y sin chocar con los campos de texto.
5. Ningún enlace abre el CRM PHP (`lib/crm-pendiente.ts` es la única lista permitida).
