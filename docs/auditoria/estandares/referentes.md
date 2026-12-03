# Estándar · Referentes de código abierto (REF)

Lo usa `auditor-referentes`. Los hallazgos siguen `_formato.md`; cada regla se cita como `referentes.md §N`. Todos usan
React y TypeScript, como Ecognia. Se usan **de referencia**: no se copia su código ni su estilo; manda el kit.

1. **Qué referente para cada módulo:**
   | Módulo de Ecognia | Referente | Repositorio |
   |---|---|---|
   | Contactos, Empresas, Ventas, Cotizaciones | Atomic CRM (React + shadcn/ui) | github.com/marmelab/atomic-crm |
   | Pacientes, Historia clínica, documentos médicos | Medplum (historia clínica FHIR) | github.com/medplum/medplum |
   | Agenda y reserva en línea | Cal.com (Next.js + Tailwind) | github.com/calcom/cal.com |
   | Tareas y kanban | Plane (Next.js) | github.com/makeplane/plane |
   | Todo el CRM (vistas, ficha, Ctrl+K) | Twenty (lo audita `auditor-consistencia-twenty`) | github.com/twentyhq/twenty |
   | Dashboard y Reportes | Tremor y los bloques de shadcn/ui | github.com/tremorlabs/tremor · ui.shadcn.com |
   | Piezas base (diálogos, menús, Combobox) | Radix y shadcn/ui | radix-ui.com · ui.shadcn.com |
2. **Criterios que se comparan:** lista (densidad, columnas, selección, acciones en lote), ficha del registro (encabezado,
   edición en línea, línea de tiempo), filtros y vistas guardadas, Ctrl+K y atajos, estados (cargando, vacío, error, sin
   conexión), celular, accesibilidad y velocidad percibida.
3. **Cada hallazgo** dice cómo lo hace el referente (archivo o pantalla), cómo lo hace Ecognia y la diferencia concreta,
   con el beneficio para la recepción, el médico o la caja.
4. **No se propone:** otra librería, otro kit ni un estilo visual del referente. Si un patrón pide una dependencia nueva,
   se anota como «pregunta para Carlos».
