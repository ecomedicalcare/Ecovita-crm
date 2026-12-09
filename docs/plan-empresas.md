# Plan estratégico · Empresas y salud ocupacional (Carlos, 22-nov-2026)

> Estado: **propuesta para que Carlos la revise.** No se construye nada de aquí hasta que apruebe el plan (o lo ajuste).
> Pedido: «tabla igual a la de PACS con los pacientes de la empresa, importar sus empleados por Excel, KPI de monto
> facturado, atendidos y sin atender… conectado con Facturación y Finanzas (cotización, comprobante de pago, monto total),
> Evaluación médica, Certificados y el Reporte de salud: salud ocupacional en República Dominicana, todo interconectado».

## 1 · La idea en una frase
**Empresas pasa de ser una libreta de contactos a ser el tablero de cada cliente corporativo**: desde la cotización hasta
el cobro, pasando por la jornada de evaluaciones, los certificados de aptitud y el Reporte de salud, sin salir de su ficha.

## 2 · El recorrido completo (un cliente corporativo)
```
Cotización ──► Aceptada ──► Nómina de empleados ──► Jornada (Agenda) ──► Evaluaciones + estudios (PACS, lab)
   │             (enlace                (Excel o                 (citas en bloque)          │
   │              público)               lector de cédula)                                   ▼
   │                                                                           Certificados de aptitud
   ▼                                                                                          │
Tarifario de la empresa ◄──────────── Factura e-CF consolidada ◄──── Reporte de salud ◄───────┘
(precios por examen)                    (crédito fiscal, anexo        (ya existe)
                                         por empleado)  ──► Cobro / comprobante ──► Estado de cuenta
                                                                         │
                                 Vigencias que vencen ──► nueva jornada sugerida (el ciclo vuelve a empezar)
```
Cada paso deja su huella en la ficha de la empresa y en la bitácora; Eco (la IA) puede leerlo todo para resumir.

## 3 · La ficha de la empresa, reordenada (pestañas `PestanasGoo`)
| Pestaña | Qué tiene |
|---|---|
| **Resumen** | KPI (§4), próxima jornada, alertas (vencidas, por vencer, facturas vencidas), actividad reciente |
| **Empleados** | La tabla tipo PACS (§5) con importación (§6) |
| **Jornadas** | Operativos de evaluación: fecha, lugar (en la clínica o en la empresa), servicios, empleados citados/atendidos |
| **Evaluaciones** | Las de la empresa (ya existe) con filtros por tipo de examen y aptitud |
| **Certificados** | Certificados de aptitud emitidos, vigencia, descarga y envío en lote (ZIP) |
| **Reporte de salud** | Emitidos (ya existe) + «Emitir nuevo» con el periodo de la jornada |
| **Finanzas** | Cotizaciones, facturas e-CF, pagos y comprobantes, estado de cuenta, tarifario (§7) |
| **Contrato** | Servicios contratados, vigencia del acuerdo, días de crédito, contactos de RR. HH. y de pagos |
| **Correos y documentos** | Lo enviado (ya existe) y los documentos del cliente (contrato firmado, RNC, órdenes de compra) |

## 4 · Indicadores (KPI) de la empresa
Con `KpiChispa` y `Contador` del kit, en una franja de cifras que se reparte sola (4 → 2 → 1):

**Dinero** — facturado (año, mes, total) · cobrado · **por cobrar** con antigüedad (0-30, 31-60, +60 días) · ticket promedio
por empleado · cotizaciones abiertas y tasa de aceptación · margen de la jornada (precio − costo de insumos del Inventario).

**Atención** — empleados registrados · **atendidos** en el periodo · **sin atender** (registrados sin evaluación vigente) ·
cobertura % (anillo) · tiempo medio desde la jornada hasta el certificado · próxima jornada.

**Salud** — aptos · aptos con restricciones · no aptos · vigencias vencidas y por vencer (30/60 días) · hallazgos más
frecuentes (presión alta, IMC, audiometría, visión) leídos del Reporte de salud · tendencia contra la jornada anterior.

**Relación** — cumplimiento del contrato (servicios hechos / contratados) · última comunicación · satisfacción (encuesta).

## 5 · Tabla de empleados (la misma pieza de PACS: `.ck-lista` + `.ck-filas`, título «Acciones»)
- **Columnas:** empleado (foto/iniciales, cédula o pasaporte) · cargo y área · tipo de examen pendiente · última
  evaluación · aptitud (sello) · vigencia (vence en…) · estudios pendientes (PACS/lab) · acciones.
- **Filtros:** estado (sin evaluar, citado, en proceso, finalizado, vencido, por vencer), área, cargo, puesto de riesgo,
  sexo, edad, jornada. Fichas con conteo como las de PACS.
- **Acciones por fila:** nueva evaluación · agendar · ver historia · certificado · enviar a RR. HH. · desvincular.
- **Selección múltiple:** agendar jornada · crear evaluaciones «solicitadas» · generar certificados · enviar · exportar.
- Pagina con la paginación del kit; sin datos clínicos detallados en la tabla (solo estado y aptitud).

## 6 · Importar empleados (Excel/CSV) — sin duplicar pacientes
1. **Plantilla descargable** (.xlsx con `lib/xlsx-libro.ts`): cédula/pasaporte, nombres, apellidos, sexo, nacimiento,
   teléfono, correo, cargo, área, puesto de riesgo, fecha de ingreso, tipo de examen.
2. **Subir y mapear columnas** (si el Excel de la empresa tiene otros nombres, se emparejan una vez y se recuerda).
3. **Vista previa con validación**: cédula dominicana con su dígito verificador (`validar.cedula` del kit), fechas,
   correos; marca en rojo lo que falla y en ámbar lo dudoso.
4. **Emparejar con pacientes existentes por cédula/pasaporte**: si ya es paciente, se **vincula** (no se crea otro); si
   trabajaba en otra empresa, se muestra y se decide.
5. **Importar en lote** con un número de lote: bitácora, resumen (nuevos, vinculados, omitidos) y **deshacer el lote**.
6. **Bajas**: los que ya no vienen en la nómina se marcan «ya no labora» en esa empresa (el paciente no se borra).
- Alternativas: pegar desde Excel, o el **lector de cédula/pasaporte** ya hecho para registrar en la jornada.

## 7 · Finanzas de la empresa (se conecta con Facturación/Ventas cuando se construya, `plan-modulos-nuevos.md` §3)
- **Tarifario por empresa:** precio por tipo de examen o paquete (pre-empleo, periódico, egreso, reintegro, trabajo en
  alturas, manipulador de alimentos…), descuentos por volumen; sale del catálogo de Ítems y se puede personalizar.
- **Cotización por servicio:** se arma desde el tarifario × cantidad de empleados; PDF con el membrete de
  Configuraciones; **enlace público para aceptarla** (firma o «Acepto» con nombre y cédula) → queda «aceptada» con fecha.
- **Factura e-CF consolidada** por jornada o por mes (crédito fiscal), con **anexo por empleado** (Excel) y la orden de
  compra del cliente; la empresa es un contacto de `finanzas.contactos` (el mismo catálogo que ya usan los proveedores).
- **Cobros y comprobante de pago:** pagos parciales, recibo PDF con QR de validación, retenciones, días de crédito.
- **Estado de cuenta** (PDF/Excel) y **recordatorio de cobro** por correo con plantilla.
- Todo alimenta **Finanzas** (tablero), CxC de Tesorería y la Contabilidad, como el resto del plan financiero.

## 8 · Cómo se conecta con lo que ya existe
| Módulo | Conexión |
|---|---|
| **Agenda** | Jornada = bloque de citas para la empresa (en la clínica o «en sitio»); citar desde la tabla; al completar, se descuentan insumos |
| **Evaluación médica** | Tipo de examen ocupacional, aptitud y restricciones (ya están); se crean «solicitadas» en lote desde la jornada |
| **Certificados** | Certificado de aptitud por empleado; descarga/envío en lote; QR de validación pública |
| **PACS / Laboratorio** | Estudios de la jornada (RX tórax, audiometría…) aparecen como pendientes en la fila del empleado |
| **Reporte de salud** | Se emite por jornada o periodo; sus hallazgos alimentan los KPI de salud |
| **Inventario médico** | Costo de insumos por jornada → margen real del cliente |
| **Facturación / Tesorería** | Cotización → factura e-CF → cobro → estado de cuenta (§7) |
| **Communication Hub** | Correos y WhatsApp a RR. HH. y a los empleados (citación, resultados listos) |
| **Eco (IA)** | Resumen ejecutivo del cliente, riesgos de salud del grupo, borrador de cotización y del correo de cobro |

## 9 · Salud ocupacional en República Dominicana (a confirmar con asesoría legal antes de construir)
- Marco: Ley 87-01 (Seguridad Social y riesgos laborales, IDOPPRIL), Reglamento de Seguridad y Salud en el Trabajo
  (Decreto 522-06: exámenes pre-empleo, periódicos y de reintegro según el riesgo del puesto) y Ley 42-01 General de Salud.
- **Confidencialidad:** la empresa recibe **aptitud y restricciones**, nunca diagnósticos ni resultados clínicos; el
  Reporte de salud para la empresa ya va anonimizado (reporte-salud-1). El trabajador firma su consentimiento.
- Periodicidad por riesgo del puesto → la vigencia sugiere la próxima jornada automáticamente.

## 10 · Portal de la empresa (fase final, con el Communication Hub)
RR. HH. entra con su usuario: ve su nómina y el estado de cada empleado (citado, atendido, apto…), descarga certificados,
cotizaciones, facturas y su estado de cuenta, acepta cotizaciones y sube la nómina actualizada. Sin datos clínicos.

## 11 · Datos (PostgreSQL, esquema `ocupacional`)
`empleados` (vínculo empresa ↔ paciente con cargo, área, puesto de riesgo, ingreso, estado, lote de importación; hoy
`clinico.pacientes.empresa_id/cargo/area` se migra aquí para permitir historial de empresas) · `importaciones` (lotes) ·
`tarifario` · `contratos` · `jornadas` y `jornada_empleados` · `empresas.contacto_id` → `finanzas.contactos`.
Cotizaciones, facturas y cobros viven en Ventas/Tesorería (no se duplican). **A esta cuenta solo le queda la migración
039**: hay que acordar un rango nuevo de números antes de empezar.

## 12 · Rondas propuestas (cada una completa antes de la siguiente)
1. **empresas-3 · Empleados y KPI de atención:** tabla tipo PACS, importación Excel con emparejamiento y deshacer, KPI de
   atención y salud, pestañas nuevas de la ficha.
2. **empresas-4 · Jornadas (hecha, 9-dic-2026, migración 089):** jornada con Agenda (citas en bloque), evaluaciones solicitadas en lote, certificados en lote.
3. **empresas-5 · Tarifario y cotización (hecha, 9-dic-2026, migración 090):** primera pieza de Ventas (cotización con PDF, enlace de aceptación) — necesita
   Configuraciones (logo y datos) y el catálogo de Ítems.
4. **empresas-6 · Factura, cobro y estado de cuenta (hecha, 9-dic-2026, migración 093):** factura consolidada con anexo, cobro en Ventas, estado de cuenta, recordatorio y KPI de dinero.
5. **empresas-7 · Portal (hecha, 9-dic-2026, migración 094).** Eco en la ficha (§8) pasa al plan del asistente
   (`docs/plan-asistente-ia.md` §5, «Eco en Empresas»): se construye cuando Eco exista (decisión de Carlos, 9-dic-2026).

## 13 · Decisiones de Carlos (9-dic-2026)
1. **Sí:** se arranca por empresas-3 aunque Facturación no esté completa.
2. **Sí:** la cotización se hace ya, en el esquema de Ventas, para no rehacerla.
3. **Tipos de examen:** no hay lista. Se siembran los habituales (pre-empleo, periódico, egreso, reintegro, trabajo en
   alturas, manipulador de alimentos) en `ocupacional.tipos_examen`. La clínica pone los precios en el tarifario (empresas-5).
4. **Sí:** jornadas en la clínica y «en sitio» (en la empresa).
5. **Migraciones:** la regla del traspaso §4. El número `sql/pg/NNN` se toma justo antes de crearla, mirando `main`. Si
   choca al fusionar, se renumera la propia. empresas-3 usó la **088**.
6. **Portal (empresas-7):** RR. HH. entra con un enlace de un solo uso al correo, sin contraseña (sesión de 12 h); las
   cuentas del portal son aparte de las del CRM y se crean desde la ficha.
7. **Nómina por el portal:** queda «recibida»; la clínica la revisa con la vista previa (nuevos, cambios, bajas) y la aplica
   o la descarta.
8. **Eco en Empresas:** no es una ronda de Empresas; va en `plan-asistente-ia.md` §5 porque el asistente aún no existe.
