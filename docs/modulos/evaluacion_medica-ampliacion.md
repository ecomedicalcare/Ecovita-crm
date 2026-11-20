# Evaluación médica · ampliación pedida por Carlos (18-nov-2026)

Fuente: dos grabaciones de un sistema de salud ocupacional (referencia de **funciones**, nunca de diseño: todo se hace
con el kit) y la lista de criterios de sus capturas. Complementa `evaluacion_medica.md`; las rondas quedan así:

| Ronda | Qué entra |
|---|---|
| **evaluacion-2a** ✅ | Formulario: las 15 secciones del CRM + (2a bis ✅) quirúrgicos y alergias, laborales, agudeza visual, hallazgos y referidos por sección, «Ninguno», talla en ft·in: 18 secciones |
| **evaluacion-2b** ✅ (datos, audiograma, lecturas, adjuntos, visor, extracción local + IA opcional) | Pruebas: audiometría con audiograma, espirometría, laboratorios y rayos X; adjuntar el reporte y «Extraer datos del documento» con la IA |
| **evaluacion-2c** (parte 1 ✅: motor de hallazgos, CIE-10 sugeridos, post-evaluación) | Diagnósticos CIE-10 sugeridos, post-evaluación (recomendaciones y alertas), aptitud sugerida + decisión del médico en 2 pasos, «Completar y firmar» |
| **evaluacion-3** | PDF: certificado de aptitud y expediente completo con opciones; QR; correo, WhatsApp y empresa; ZIP; visor de estudios |
| **evaluacion-4** ✅ | Enlaces: Agenda → evaluación «solicitada»; evaluación finalizada → prellena la historia clínica |
| **pacientes-5** | Nuevo paciente en 3 pasos con lectura de cédula/pasaporte (recortar → OCR → datos para verificar) |

## Lo que muestra la grabación del flujo de la evaluación (17 pasos)
1. **Antecedentes personales patológicos:** casillas (Ninguno, Diabetes, HTA, Cardiopatías, Renales, Hepáticas,
   Neurológicas, Cáncer, Otras) + detalle. *Hoy:* «Sí / Niega» por antecedente → se conserva y se agrega «Ninguno».
2. **Referidos a especialistas** en cada sección («Agregar referido»: especialidad + motivo).
3. **Antecedentes quirúrgicos, familiares, alergias, medicamentos, hábitos** (quirúrgicos y alergias son nuevos como sección).
4. **Antecedentes laborales:** puestos anteriores (puesto, empresa, años, exposiciones a riesgo) y «¿Ha sufrido
   accidentes en trabajos anteriores?». *Nuevo.*
5. **Signos vitales** con peso en lb y **altura en pies/pulgadas** (además de kg/cm), IMC automático y **hallazgo
   automático** («Niveles tensionales elevados 140–159/90–99») con aviso, que se puede completar con una recomendación
   («Referir al cardiólogo…»). *Hoy hay semáforo; falta convertirlo en hallazgo registrado.*
6. **Examen físico** con «Agregar hallazgo en esta sección».
7. **Agudeza visual** (OD/OI con y sin lentes, visión de colores). *Nuevo.*
8. **Audiometría:** valores en dB por frecuencia (500–8000 Hz) OD/OI, **audiograma** con zonas (normal, leve,
   moderada, severa), resultado por oído (p. ej. «Hipoacusia moderada»), adjuntar PDF y extraer con IA. *Nuevo.*
9. **Espirometría:** FVC (% predicho), FEV1, FEV1/FVC, resultado; adjuntar y extraer. *Nuevo.*
10. **Laboratorios:** estado general (Normal/Alterado) + resumen; adjuntar y extraer. *Hoy: estudios A–D con resultado.*
11. **Rayos X:** tipo, radiólogo, fecha y hallazgos del reporte; adjuntar y extraer. *Hoy: Rx de tórax con resultado.*
12. **Diagnósticos CIE-10:** sugeridos a partir de los hallazgos («sin verificar»: Confirmar / Descartar) y búsqueda por
    código o nombre. *Nuevo (el catálogo CIE-10 ya existe en Historia clínica).*
13. **Post-evaluación:** «Generar automáticamente» recomendaciones, alertas críticas y estudios complementarios.
14. **Aptitud:** sugerencia automática por severidad de los hallazgos (lista de hallazgos con su severidad) y **decisión
    final del médico** en 2 pasos (Apto / Apto con restricciones / No apto… → tipo de restricción) + casillas de
    restricciones y recomendaciones. *Hoy: 4 opciones + texto.* Las reglas de severidad, editables en Configuraciones.
15. **«Completar y firmar esta evaluación»:** aviso de que ya no se podrá editar; genera el certificado y avisa a la empresa.
16. **Certificado de aptitud** con resultado destacado, restricciones, firma, sello y QR; opciones: solo certificado o
    expediente completo + certificado, incluir historia clínica, incluir resultados de pruebas, mostrar restricciones;
    membrete del centro, de la empresa o sin membrete; Descargar, Imprimir, Enviar.

## Motor de hallazgos automáticos (captura «Lectura de estudios y hallazgos»)
Cada sección convierte sus datos en **hallazgos con severidad** (los que alimentan CIE-10, post-evaluación y aptitud).
Las reglas y umbrales viven en una tabla editable desde Configuraciones › Evaluación médica (criterio «reglas editables»).
| Sección | Datos que lee | Hallazgos que detecta |
|---|---|---|
| Signos vitales | PA sistólica/diastólica, IMC (peso + altura), FC, temperatura, SpO2 | HTA estadio 1–2 (y crisis), obesidad clase I–III, taquicardia/bradicardia, fiebre, hipoxemia |
| Audiometría | Umbrales 250–8000 Hz por oído; comparación con la audiometría anterior (*baseline*) | Hipoacusia leve/moderada/severa, asimetría entre oídos, trauma acústico (caída en 4000 Hz), cambio vs. anterior |
| Visiometría | Agudeza visual con y sin corrección, visión cromática, estereopsis | Miopía, hipermetropía, astigmatismo, daltonismo, defectos binoculares, defecto refractivo no corregido |
| Espirometría | FVC, FEV1, FEV1/FVC vs. valores predichos | Patrón obstructivo, restrictivo o mixto |
| Laboratorios | Glicemia, HbA1c, perfil lipídico, hemograma, función renal y hepática… | Prediabetes/diabetes, dislipidemia, anemia, leucocitosis, alteración renal/hepática… |
| Examen físico y rayos X | Hallazgos que marca el médico o vienen del reporte | Hallazgo anormal por sistema (con su severidad) |
La «sección» guarda cada hallazgo como dato (sección, código, texto, severidad, origen: automático o del médico,
confirmado o descartado), así el médico puede descartar uno sugerido y queda la traza.

## Lo que muestra la grabación del registro del paciente
1. **Nuevo paciente en 3 pasos:** Empresa (opcional) → Documento → Datos.
2. **Documento:** pestañas Cédula / Pasaporte; subir foto o PDF (o cámara en celular); «Ingresar datos manualmente».
3. **«Ajusta el recorte del documento»:** marco que se arrastra y se ajusta por las esquinas, con el aspecto fijo de la
   cédula (mejora la lectura); Cancelar / Continuar; «Cargando imagen…» y lectura.
4. **Datos** prellenados para verificar: cédula, sexo, nombre, apellido, fecha de nacimiento, nacionalidad, teléfono,
   correo, cargo, área, dirección → «Registrar paciente».
5. **Ficha:** datos personales y laborales, vacunas (registrar: vacuna, dosis, lote, aplicada, vence, aplicada por,
   notas), historial de evaluaciones y «Nueva evaluación».

## Validación de los enlaces que pidió Carlos (hoy)
- **Agenda → Evaluación médica:** ❌ no existe. La Agenda crea estudios de PACS al completar la cita
  (`agenda/pacs.ts`, por `pacs_modalidad` de la subcategoría del ítem), pero no evaluaciones. **Propuesta:** igual que
  PACS: la subcategoría del ítem lleva «genera evaluación médica» (encendido de fábrica en Certificados y Consultas);
  al completar la cita se crea la evaluación en estado **«Solicitada»** (nueva pestaña en la lista) con el médico y la
  empresa de la cita, sin duplicar si se completa dos veces.
- **Evaluación → Historia clínica:** ❌ solo se lista en la pestaña Documentos; no se prellena. **Propuesta:** al
  finalizar, si el paciente no tiene expediente se crea; se copian antecedentes personales y familiares, alergias,
  medicamentos, hábitos, vacunas y signos vitales a `clinico.hc_*` **solo donde no haya dato** (nunca pisa lo que el
  médico escribió), con la marca «desde la evaluación EVAL-…». La evaluación sigue siendo una sola.

## Criterios de las capturas: Evaluación médica y Certificados hoy
| Criterio | Hoy | Dónde entra |
|---|---|---|
| Lectura de cédula y pasaporte | ❌ | pacientes-5 (local: MRZ, código de barras y OCR por zonas) |
| Sello médico digital (firma + sello en el PDF) | ✅ Certificados · ⏳ Evaluación | evaluacion-3 |
| Audit log | 🟨 bitácora (`sistema.auditoria`), no inmutable | propuesta: tabla de solo inserción con huella encadenada |
| Exportación a Excel | 🟨 Certificados: CSV · Médico-legales: Excel | evaluacion-3 y certificados (Excel) |
| La marca de su centro | ✅ logo en PDF y correos | — |
| Multi-sede | ❌ | decisión de arquitectura aparte (no es de este módulo) |
| WhatsApp al trabajador | ✅ Certificados · ⏳ Evaluación | evaluacion-3 |
| Entorno de pruebas | ❌ (solo la base local de desarrollo) | propuesta aparte |
| Reglas de catálogo editables (umbrales) | ❌ la clasificación usa umbrales fijos | evaluacion-2c (Configuraciones) |
| Aptitud sugerida (por severidad) | ❌ hoy: 4 clases fijas | evaluacion-2c |
| Edición en tiempo real (varios médicos) | ❌ | propuesta aparte (necesita conexión en vivo; revisar con el hosting) |
| Firma por reasignación (reabre e invalida el enviado) | 🟨 se elige el médico; no invalida lo enviado | evaluacion-2c / 3 |
| Verificación pública por QR | ✅ Certificados · ⏳ Evaluación | evaluacion-3 |
| Trazabilidad del certificado | 🟨 actividad del certificado; falta «entregado / reabierto» | evaluacion-3 |
| Historial por sección (versiones) | ❌ | evaluacion-2c |
| Notificaciones (por vencer, etc.) | 🟨 campana general | evaluacion-3 |
| Tour guiado | ❌ | con Eco (asistente IA, al final) |
| Multi-idioma | ✅ Certificados ES/EN · ❌ Evaluación | evaluacion-3 (certificado de aptitud ES/EN) |

## Decisión de Carlos: lectura de cédula y pasaporte LOCAL (sin proveedor de IA) — 18-nov-2026
Todo corre en el navegador: la foto no se sube ni sale del centro. Orden de lectura:
1. **Pasaporte → zona MRZ** (las 2 líneas con `<<<`, estándar internacional): OCR solo de esa franja y validación con sus
   dígitos de control (si no cuadran, se avisa). Da nombre, apellidos, número, nacionalidad, nacimiento, sexo y vencimiento.
2. **Cédula → código de barras del reverso** (si lo trae): lectura exacta con ZXing (WASM, Apache-2.0). *Por confirmar con
   cédulas reales (versión anterior y la nueva con chip).*
3. **Cédula → OCR por zonas del frente** (respaldo): como el recorte tiene el aspecto fijo de la cédula, cada dato cae en
   la misma zona. Preproceso (gris, contraste, umbral, enderezar) → Tesseract (tesseract.js WASM, Apache-2.0) por zona con
   caracteres permitidos (solo dígitos en el número, letras en nombres) → validación: dígito verificador de la cédula
   (algoritmo de la JCE), fecha real y edad lógica, corrección con lista de nombres y apellidos frecuentes.
4. **Verificar datos:** formulario prellenado con los campos dudosos resaltados; siempre lo confirma una persona.
- Cámara del celular con marco guía y disparo automático cuando la imagen está nítida.
- El motor (~5–10 MB) se descarga una vez y solo al usarlo, **servido desde Ecognia** (sin CDN, por la CSP).
- Calibración: Carlos enviará fotos de cédulas de ejemplo (frente y reverso, ambas versiones) y un pasaporte; se usan
  solo en local y **nunca se guardan en el repositorio**.
- Los reportes de estudios (audiometría, espirometría…) también se intentan leer en local (texto del PDF); la IA externa
  queda como opción apagada que Carlos podría encender después en Configuraciones.

## Decisión de Carlos: IA externa OPCIONAL en «Extraer datos» — 19-nov-2026
La lectura local sigue siendo la de siempre; además se puede usar una IA externa, siempre a elección:
- **Configuraciones › Evaluación médica › Lectura de documentos:** interruptor «Permitir IA externa» (apagado de
  fábrica) y proveedor (el que ya tiene configurado el CRM: Anthropic o Gemini, con su clave guardada en el servidor,
  nunca en el navegador). Solo el administrador lo cambia.
- **En la pantalla:** «Extraer datos» lee en local; si la IA está permitida aparece además **«Extraer con IA»**, que avisa
  qué se envía antes de hacerlo. Aplica a los reportes de pruebas (audiometría, espirometría, laboratorio, rayos X) y a
  la cédula/pasaporte del registro de pacientes.
- **Privacidad:** se envía solo el documento (o su texto), sin nombre ni datos del paciente que no estén en él; la clave
  y la llamada salen desde la API de Ecognia (permiso `puede_crear_evaluaciones`); cada uso queda en la bitácora
  (quién, qué documento, proveedor); el resultado siempre lo revisa y confirma el médico antes de guardarse.
- Si la IA falla o no responde, se ofrece la lectura local; nunca se rellena nada sin confirmación.
