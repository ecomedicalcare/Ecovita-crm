# Plan: auditoría del CRM completo por capas (al terminar la migración)

> Pedido de Carlos (27-nov-2026): entender todo lo que compone un CRM clínico, no solo Ecognia, y con eso crear agentes
> especializados que examinen el CRM completo. **Se hace al culminar la migración**, junto con la auditoría final
> (`docs/plan-auditoria-final.md`) y la revisión UI/UX clínica. Esquema visual: el artifact «Anatomía de un CRM clínico»
> (27-nov).

## Las 13 capas de un CRM clínico y quién las audita
| # | Capa | Qué se desarrolla | Agentes de hoy | Estado | Hueco |
|---|---|---|---|---|---|
| 1 | Base de datos | Modelo, índices, transacciones, migraciones, borrado lógico, respaldos, cifrado, retención | auditor-datos, auditor-flujos | Parcial | Respaldos y prueba de restaurar, cifrado, retención |
| 2 | Código | Lenguaje y tipos, arquitectura en capas, duplicado, librerías, errores | auditor-codigo | Parcial | Mapa de arquitectura, librerías vulnerables y licencias |
| 3 | Backend y API | Contrato de rutas, validación, reglas, idempotencia, tareas en segundo plano, errores, límites | auditor-flujos, auditor-finanzas | Parcial | Contrato uniforme, colas y reintentos |
| 4 | Seguridad y bitácora | Sesión, 2FA, roles, OWASP ASVS 5.0, bitácora inalterable de accesos (ONC §170.315(d)(10)) | auditor-seguridad, auditor-roles | Cubre | Bitácora de **lecturas** de la historia clínica |
| 5 | Integraciones | DGII, ARS, PACS/DICOM, laboratorios, correo, SMS, WhatsApp, pagos, HL7/FHIR | auditor-finanzas (DGII) | Falta | Todo lo demás: caídas, reintentos, credenciales |
| 6 | Frontend | HTML semántico, CSS (sistema de diseño, responsive, temas), JS (estado, formularios, caché, sin conexión), estados, accesibilidad, rendimiento, textos | auditor-ui, -responsive, -estados, -accesibilidad, -textos, -rendimiento, -humo | Cubre | Usabilidad con tareas reales |
| 7 | Impresos | Plantillas por papel, tickets, firma, sello, QR, saltos de página, adjuntos | auditor-impresos | Cubre | Adjuntos (tipo, tamaño, privados) |
| 8 | Comunicaciones | Recordatorios, plantillas, canal preferido, baja, historial de envíos | auditor-impresos (aspecto) | Falta | A tiempo, una vez, a quien debe, con consentimiento |
| 9 | Reportes | Indicadores, reportes fiscales, exportaciones, rendimiento con años de datos | auditor-finanzas, auditor-flujos | Parcial | Que cada indicador y exportación cuadre |
| 10 | Infraestructura | Servidor, HTTPS, entornos, CI/CD y vuelta atrás, claves, monitoreo, recuperación ante desastre | auditor-rendimiento, auditor-seguridad (de paso) | Falta | Agente de operación |
| 11 | Calidad y pruebas | Unitarias, integración, punta a punta, regresión visual, datos de prueba | auditor-pruebas, auditor-humo | Cubre | Semilla de datos y capturas de referencia |
| 12 | Leyes | Ley 172-13 (datos personales y de salud), Ley 42-01, secreto profesional, retención, DGII | auditor-finanzas (fiscal) | Parcial | Cumplimiento de datos de salud |
| 13 | Funciones de negocio | Pacientes, agenda, portal, historia, documentos, laboratorio, imágenes, facturación, caja, POS, ARS, inventario, compras, contabilidad, nómina, campañas, encuestas, referidos, telemedicina, permisos, configuración, IA | auditor-paridad (solo contra el PHP) | Parcial | Comparar contra un CRM clínico completo |

Calidad medida con las 9 características de ISO/IEC 25010:2023: adecuación funcional, eficiencia de desempeño,
compatibilidad, usabilidad, fiabilidad, seguridad, mantenibilidad, portabilidad y seguridad física (safety).

## Agentes a crear (al terminar la migración)
1. **auditor-funcional** (el más importante): compara contra lo que debe tener un CRM clínico, no contra el PHP. Revisa ARS,
   portal del paciente, campañas, encuestas, seguimiento y telemedicina, y entrega lo que falta por prioridad.
2. **auditor-cumplimiento:** Ley 172-13 y Ley 42-01: consentimiento, acceso del paciente a sus datos, retención, quién vio
   cada historia y bitácora inalterable.
3. **auditor-operacion:** despliegue y vuelta atrás, HTTPS, variables, monitoreo y alertas, respaldos fuera del servidor y
   prueba real de restaurar.
4. **auditor-integraciones:** cada conexión externa: caídas, reintentos, credenciales y registros.
5. **auditor-comunicaciones:** que los mensajes salgan a tiempo, una vez, a quien debe y con consentimiento.
6. **auditor-reportes:** indicadores, gráficas y exportaciones que cuadren con los datos.
7. **auditor-arquitectura:** mapa del código, dependencias entre módulos, librerías y contrato de la API.

## Fuentes
- Componentes de un CRM de salud: Zoho Healthcare CRM, Salesforce Clinic Management, Fullscript, HackerNoon.
- ISO/IEC 25010:2023 (iso.org, arc42).
- ONC §170.315(d)(10), auditoría de acciones sobre información de salud (healthit.gov).
- OWASP ASVS 5.0 (github.com/OWASP/ASVS).
- Ley 172-13 sobre protección de datos personales y Ley 42-01 General de Salud (República Dominicana).
