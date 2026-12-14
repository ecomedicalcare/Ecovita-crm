---
name: crm-forms-ux
description: Formularios, modales, cajones y validaciones en Ecognia. Úsala al construir o revisar cualquier formulario, modal, hoja (Sheet), confirmación o validación: etiquetas, obligatorios, mensajes de error, validación al salir del campo, foco al primer error, doble envío, carga, atajos y responsive. Resume y apunta a docs/auditoria/estandares/formularios-validacion.md, docs/sistema-ecognia.md §5, §7–8 y la skill ecognia-arquitectura.
---
# Formularios, modales y validaciones (Ecognia)

Fuentes que mandan: `docs/auditoria/estandares/formularios-validacion.md`, `docs/sistema-ecognia.md` §5 (K1–K4), §6 (N6),
§7 (S1–S4), §8 (T-V1–T-V3), §11 (API2) y la skill `ecognia-arquitectura`.

## Piezas (nunca a mano)
`Formulario`, `Campo`, `CampoArea`, `Seleccion`, `Fecha` (`nacimiento` para nacimientos), `Hora`, `Casilla`, `Opcion`,
`GrupoOpciones`, `Interruptor`, `Alternar` (2–3 opciones), de `components/ecognia` y `@/kit`. Modal: `Dialog`/`AlertDialog`;
cajón: `Sheet` (`rounded-t-xl` abajo en el celular). Panel lateral para editar sin perder la lista; modal solo para confirmar
o tareas cortas (N6).

## Reglas
1. **Etiqueta visible** siempre (no solo placeholder); obligatorios con `obligatorio` (asterisco del kit).
2. **La misma regla en pantalla y API:** esquema Zod en `packages/shared`, mensajes de `MENSAJES_VALIDACION` o del
   esquema. Reglas que dependen de otro campo en una función aparte (Zod salta `superRefine` si otro campo falla) para
   mostrar todos los errores de una vez.
3. **Cuándo validar:** al salir del campo (solo ese campo) y al enviar (todos). Al corregir, el error se limpia. Nunca
   pintar todo de rojo al abrir.
4. **Foco al primer error** al enviar, en el orden de la pantalla (`data-campo`); el error se anuncia (`role="alert"` o
   `FieldError`).
5. **Mensajes útiles y en español:** qué pasó y cómo arreglarlo, con ejemplo («La cédula tiene 11 dígitos. Ejemplo:
   001-1234567-8»). De tú en el CRM, de usted con el paciente.
6. **Entrada cómoda:** `inputMode` y `autoComplete` correctos, máscaras (cédula, teléfono) que aceptan pegar y teclear.
7. **Envío:** botón con verbo («Guardar cita»), estado cargando, sin doble envío, error de la API con salida y reintento;
   éxito con aviso (`sonner`) y, donde se pueda, «Deshacer».
8. **Cambios sin guardar:** avisar antes de cerrar el modal o salir.
9. **Confirmaciones** solo para lo destructivo o irreversible (`AlertDialog`, botón con el verbo exacto: «Anular factura»).
10. **Atajos:** Enter envía en formularios de una línea; Escape cierra modales; Ctrl+K donde haya búsqueda.
11. **Responsive:** una columna en el celular, `sm:grid-cols-2` después; `grid-cols-1 min-w-0` para que nada ensanche la
    página; botones de 48 px en táctil y en páginas públicas (E5), una sola acción principal (T5).

## Comprobar
Agentes `auditor-formularios-validacion` (FRM), `probador-botones` (BTN), `auditor-contratos` (CON) y `guardian-espaciado`.
