# Avance de la migración por módulo

Fuente: `MAPA-CRM.md` del CRM PHP (repo `carcopilator`). Flujo y reglas: [`../flujo-migracion.md`](../flujo-migracion.md).
Estados: ⬜ pendiente · 🟨 en curso · ✅ migrado (paridad completa y validado por Carlos).

| Fase | Módulo (clave) | Archivos PHP/JS | Acciones | Estado | Ficha |
|---|---|---|---|---|---|
| 0 | Kit visual y *shell* | — | — | ✅ kit-1 · kit-2 · kit-3a (permisos y menú) · kit-3b (barra lateral) · kit-3c (header, pie, Personalizar) · experiencia (carga única, aparición, cuenta) | [kit.md](kit.md) |
| 1 | Login, 2FA y seguridad (`login`) | 12 | — | 🟨 login-1 ✅ (login, solicitar acceso, 2FA, salir) · login-2 ✅ (contraseñas y correo); falta login-3 (Google) | [login.md](login.md) |
| 1 | Mi perfil (`perfil`) | 2 | 22 | ✅ perfil-1 · perfil-2 · perfil-3 (perfil de otra persona con las acciones del superadmin) | [perfil.md](perfil.md) |
| 1 | Usuarios (`usuarios`) | 8 | 24 | ✅ usuarios-1 · usuarios-2 · usuarios-3 (lista, permisos, plantillas, solicitudes y papelera); falta solo la foto de perfil | [usuarios.md](usuarios.md) |
| 2 | Pacientes (`pacientes`) | 18 | 16 | ✅ pacientes-1 a 5 (lista igual al CRM, alta y edición, duplicados, búsqueda, ficha con sus 11 pestañas, carnet con QR, ZIP de historias clínicas y alta en 3 pasos con lectura local de cédula y pasaporte) | [pacientes.md](pacientes.md) |
| 2 | Empresas · Salud ocupacional (`empresas`) | — | — | ✅ empresas-1 y empresas-2 (pulso, filtros, tarjetas, ficha, alta/edición, papelera y restaurar, plantillas de correo, logo subido, reportes emitidos y envío con el PDF adjunto) | [empresas.md](empresas.md) |
| 2 | Médicos (`medicos`) | 5 | 26 | ✅ medicos-1 (directorio, consultorio, pacientes y evolución, consultas, agenda, horario, perfil, especialidades, vínculo con Mi perfil y Usuarios); firma/sello/foto y PDF siguen en el CRM | [medicos.md](medicos.md) |
| 2 | Historia clínica (`historia_clinica`) | 6 | 22 | 🟨 historia-clinica (las 22 acciones sobre PostgreSQL: pulso, atención de hoy, lista, expediente con 9 pestañas, consulta en 3 pasos con autoguardado, PDF) · historia-docs (pestaña Documentos con acciones rápidas y médico-legales; Vacunas con catálogo editable); espera la validación de Carlos | [historia_clinica.md](historia_clinica.md) |
| 3 | Agenda (`agenda`) | 28 | 62 | 🟨 agenda-1 ✅ (rediseño a todo el ancho sin panel lateral, 7 vistas, detalle, estados, sala de espera con turnos) · agenda-2 ✅ (crear, editar, mover arrastrando, papelera, horas libres y primer hueco, lista de espera) · agenda-3 ✅ (cobrar con asiento, anular, corregir, recibo, ticket de turno, cierre de caja) · agenda-visual ✅ · agenda-4a ✅ (avisos al paciente; envíos automáticos apagados hasta el corte); Tareas ✅ (ver su fila); faltan la pantalla TV y agenda-4c (PACS, cierre automático) | [agenda.md](agenda.md) |
| 3 | Tareas (`tareas`) | 7 | 19 | 🟨 tareas-1 (calendario Época Año/Mes/Semana/Día con zoom continuo y arrastre, bandeja por estado, aviso en la Agenda; las 19 acciones); espera la validación de Carlos | [tareas.md](tareas.md) |
| 4 | Evaluación médica (`evaluacion_medica`) | 12 | 8 | 🟨 evaluacion-1 (lista) y evaluacion-2 (formulario, pruebas, hallazgos automáticos, CIE-10, aptitud en 2 pasos, firma, historial) hechos y evaluacion-3 (PDF, certificado de aptitud, QR, correo, WhatsApp, empresas y ZIP) hechos y evaluacion-4 (Agenda → evaluación «solicitada»; firmada → prellena la historia clínica) hecha | [evaluacion_medica.md](evaluacion_medica.md) |
| 4 | Notas de evolución (`notas_evolucion`) | 13 | 9 | ✅ notas-1, 2 y 3 (lista, gráficas, filtros, vista rápida, CSV, papelera; episodio por evaluación o consulta; formulario SOAP con firma y hora; adendas; PDF carta propio y ZIP; notas en la línea de tiempo de Historia clínica) | [notas_evolucion.md](notas_evolucion.md) |
| 4 | Certificados médicos (`certificados`) | 10 | 19 | 🟨 certificados-1 (lista con pulso y pestañas, emisión de 3 zonas ES/EN, editar, renovar, traducir, anular, papelera, PDF igual al de mPDF, correo con PDF, WhatsApp, lote, ZIP, CSV, dashboard, plantillas, validación pública por QR o código, enlaces desde Historia clínica y Pacientes); espera la validación de Carlos | [certificados.md](certificados.md) |
| 4 | Indicaciones médicas (`indicaciones`) → Recetas y Órdenes | 8 | 18 | 🟨 docmed-1a ✅ (Recetas y Órdenes, emitir, editar, repetir, anular, papelera, PDF igual al CRM, QR) · docmed-1b ✅ (enviar al paciente con PDF, doble confirmación, recibo QR, ZIP, visor, enlaces desde Historia clínica); espera la validación de Carlos | [recetas-ordenes.md](recetas-ordenes.md) |
| 4 | Vademécum (`vademecum`) | 6 | 10 | 🟨 vademecum-1 (catálogo, pulso, ficha con uso real, nuevo/editar, desactivar, importar con vista previa, Excel, Recetar); espera la validación de Carlos | [vademecum.md](vademecum.md) |
| 4 | Docs. médico-legales (`documentos_legales`) | 17 | 4 | 🟨 medico-legales-1 (bandeja con pulso, pestañas, filtros y chips en la URL, selección, detalle con hoja y línea de tiempo, asistente de 3 pasos, revocar, anular, papelera, correo con PDF, CSV, Excel con membrete, ZIP, análisis; ver y firmar con pad, representante, testigo y sello; modo paciente; PDF paginado como mPDF; plantillas con editor; verificación pública por QR); espera la validación de Carlos | [medico-legales.md](medico-legales.md) |
| 4 | Plantillas (`plantillas`, Configuraciones › Indicación médica) | 3 | 5 | 🟨 plantillas-1 (tipos y plantillas rápidas con orden, color, símbolo, título y fichas; reglas al emitir y papel; enviar al paciente; recibo QR; vistas previas con el PDF y el recibo reales; acceso a las plantillas de Certificados y Médico-legales; firma y sello al validar); espera la validación de Carlos | [plantillas.md](plantillas.md) |
| 4 | Reporte de salud (`reporte_salud`) | 5 | 1 | ✅ reporte-salud-1, 2 y 3 (paridad, modo «Para la empresa», umbrales, emitir con firma y QR, Excel, enviar, tendencia, comparar empresas, prioritarios accionables, hábitos); M14 queda para Eco | [reporte_salud.md](reporte_salud.md) |
| 5 | PACS Imágenes Médicas (`pacs`) | 18 | 44 | 🟨 pacs-1 ✅ (lista, historia de imágenes, estadísticas, CSV, nuevo estudio, estados) · pacs-2a ✅ (visor, subir imágenes privadas, referencia, control, actividad, comparar) · pacs-2b ✅ (collage rehecho: calidad nativa, mosaico proporcional, cuadrícula que sigue la hoja) · pacs-3a ✅ (informe: editor con cuadros, plantillas, autoguardado, firma, corrección y versiones); · pacs-3b ✅ (PDF con QR, vista previa, verificación pública) · pacs-3c ✅ (plantillas de informe: tarjetas o tabla, categorías, cobertura, editor) · pacs-4a ✅ (envíos: mismo día en un correo, collages nativos, lote, ZIP) · pacs-4b ✅ (retención y recordatorio diario) · pacs-4c ✅ (IA: sugerir y chat) · pacs-2c ✅ (Layout libre del collage); PACS completo salvo la Papelera (con Configuraciones) | [pacs.md](pacs.md) |
| 6 | Facturación (`facturacion`) | 4 | 8 | 🔁 no se migra: se rehace como Ventas con e-CF ([plan](../plan-modulos-nuevos.md)) | — |
| 6 | Ítems (`item`) | 10 | 35 | 🟨 | item-1 e item-2 hechos (catálogo, ficha, formulario, papelera, arrastre, clasificación, numeración); falta item-3 |
| 6 | Inventario (`inventario`) | 9 | 20 | 🟨 inventario-1 ✅ (pulso, requiere atención, vistas, filtros, kardex, artículo, entrada/salida de varias líneas con escaneo y firmas, reverso al costo original, conteo protegido, catálogo sugerido, 6 reportes PDF + comprobante, CSV y Excel; numeración con candado); inventario-2 ✅ (lotes FEFO, almacenes y transferencias); inventario-3 ✅ (proveedores en Contactos, órdenes de compra con PDF y recepción parcial o total que crea la entrada); inventario-4 ✅ (insumos por estudio, consumo automático al completar la cita y devolución al reabrir, aviso de faltantes en la Agenda). Rondas completas: falta que Carlos lo valide | [inventario.md](inventario.md) |
| 6 | Panel financiero (`finanzas`) | 4 | — | ⬜ | — |
| 6 | Contabilidad (`contabilidad`) | 7 | 62 | ⬜ | — |
| 6 | Gasto Express (`gasto_express`) | 5 | — | ⬜ | — |
| 6 | Reportes (`reportes`) | 6 | — | ⬜ | — |
| 7 | Configuración (`configuracion`) | 18 | 43 | ⬜ (una subcarpeta por sección) | — |
| 7 | Papelera (`papelera`) | 23 | 32 | ⬜ | — |
| 7 | Ver logs (`ver_logs`) | 5 | 22 | ⬜ | — |
| 7 | Dashboard (`dashboard`) | 4 | 5 | ⬜ (hoy solo un saludo) | — |
| 7 | Centro de ayuda (`ayuda`) | 1 | — | ⬜ | — |
| 7 | Privacidad y términos (`privacidad`) | 1 | — | ⬜ | — |
| 7 | Compatibilidad PHP (`compatibilidad_php`) | 5 | 5 | 🔁 al final, rehecho como «Diagnóstico del sistema» de Ecovita ([plan](../plan-modulos-nuevos.md)) | — |
| 8 | Eco IA + Guía (`eco`) | 45 | 16 | ⬜ | — |
| 9 | Crons (`cron-*.php`) | 7 | — | ⬜ | — |

## Módulos nuevos (no existen en el CRM PHP)
Ventas, Compras, Tesorería, Caja chica, Contabilidad ampliada, Fiscal (perfil tributario, NCF, e-CF, calendario, reportes DGII), Nómina, Maestros, Reportes reestructurados y API e integraciones: ver [`../plan-modulos-nuevos.md`](../plan-modulos-nuevos.md).
