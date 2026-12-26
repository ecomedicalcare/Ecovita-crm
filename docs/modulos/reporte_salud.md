# Reporte de salud · Salud ocupacional (`reporte_salud`) — plan de migración y mejoras

> Estado: **aprobado por Carlos el 21-nov-2026** («procede con las mejoras que me recomiendas»): D1 sí, D2 sí, D3 = 5,
> D4 = las tres rondas del §5 en ese orden, D5 = mantener 100/75/45/15. En curso: **reporte-salud-1**.

## 1. Qué hace hoy el CRM PHP
- **Archivos:** `reporte-salud.php` (542 l.), `reporte-salud-pdf.php` (557), `reporte-salud-actions.php` (93),
  `includes/reporte-salud-logica.php` (469), `assets/js/reporte-salud.js` (327), `reporte-salud.css` (166).
- **Permisos:** `puede_ver_reporte_salud` (ver) · `puede_descargar_reporte_salud` (PDF).
- **Filtros:** empresa, desde/hasta, sexo, edad desde/hasta, estado (borrador/finalizado/anulado), períodos rápidos.
- **Clasificación por evaluación** (regla fija): PA ≥ 160/100 o IMC ≥ 35 → *referido*; sin antecedentes → *sano*;
  antecedentes + medicamentos → *tratado*; antecedentes sin medicamentos → *enfermo sin tratamiento*.
- **Pantalla:** índice de salud empresarial (0–100, pesos 100/75/45/15) con su escala; distribución; cobertura;
  urgentes / en seguimiento / con estudios pendientes; 8 gráficas (distribución, enfermedades, sexo, edad, IMC, presión,
  actividad física, hábitos); pacientes prioritarios con motivos y acción recomendada; recomendaciones automáticas;
  enfermedades; medicamentos más usados (texto libre); listado con búsqueda y filtro por clasificación.
- **PDF (mPDF, carta):** encabezado y pie por página, KPI, índice, gráficas (imágenes que el navegador manda a la sesión),
  prioritarios, recomendaciones, tablas y listado; firma del médico solo si la URL trae `?medico_id=` (la pantalla nunca
  lo manda: en la práctica sale sin médico).

## 2. Problemas encontrados (se corrigen en la migración, regla «no se replican los errores del CRM»)
| # | Problema | Efecto |
|---|---|---|
| P1 | Sin filtro de estado cuenta **borradores y anuladas** | Un reporte a la empresa incluye evaluaciones anuladas o sin terminar |
| P2 | Cuenta **evaluaciones, no personas**: un empleado evaluado 3 veces vale 3 | Distorsiona la distribución y la **cobertura puede pasar de 100 %** |
| P3 | El filtro de edad se aplica después de la consulta y **deja pasar a quien no tiene fecha de nacimiento** | Resultados que no cumplen el filtro |
| P4 | Fecha = `created_at` (cuándo se abrió), no cuándo se firmó | Una evaluación abierta en enero y firmada en marzo cae en enero |
| P5 | Trae **todas las columnas de todas las evaluaciones** y calcula en PHP; el listado no se pagina | Lento con cientos de evaluaciones; la página pesa mucho |
| P6 | Umbrales fijos en el código (160/100, IMC 35, 15 %, 10 %…) | No coinciden con los umbrales configurables de Evaluación (evaluacion-2c) |
| P7 | Aptitud tomada de `certificados_medicos`, no de la evaluación | En Ecognia la aptitud vive en la evaluación firmada (2 pasos); el certificado es opcional |
| P8 | Enfermedades solo de 7 casillas `ant_*`; ignora los **diagnósticos CIE-10** y los hallazgos automáticos | Se pierde lo que el médico diagnosticó en la evaluación |
| P9 | Estudios pendientes con catálogo fijo de 14; no ve audiometría, espirometría, visión ni toxicológico | Pendientes incompletos |
| P10 | **No respeta la autorización del paciente** (`aut_estudios`, `aut_aptitud`, `aut_no_autoriza`) | El reporte a la empresa puede mostrar nombre + diagnóstico de quien **no autorizó**: riesgo legal (Ley 172-13) |
| P11 | Las gráficas del PDF viajan al servidor y se guardan en la sesión (`preparar_pdf`) | Un paso de más, la sesión engorda y el PDF falla si expira |
| P12 | La descarga del PDF no queda en la bitácora con sus filtros | Sin trazabilidad de qué datos salieron |

## 3. Optimizaciones (técnicas, sin cambiar lo que se ve) — propuestas para la ronda 1
- **O1 · Cálculo en PostgreSQL:** una sola consulta con solo las columnas necesarias y los totales (`count … filter`) en
  la base; el navegador recibe resumen + gráficas ya armadas, no cientos de filas crudas. Meta: < 300 ms con 2.000
  evaluaciones (hoy el PHP las carga todas).
- **O2 · Listado paginado y con búsqueda en el servidor** (25 por página, como las demás listas del kit).
- **O3 · Una sola fuente de reglas:** clasificación, índice, prioritarios y recomendaciones en
  `packages/shared/src/reporte-salud.ts` (la misma que usan la pantalla, el PDF y, después, el correo y Eco).
- **O4 · PDF en el navegador** con el mismo motor de Evaluación (gráficas como imagen local, carta, encabezado y pie
  con número de página): sin `preparar_pdf` ni sesión (P11).
- **O5 · Caché corta** (60 s) por combinación de filtros; se invalida al firmar o anular una evaluación.
- **O6 · Correcciones P1–P4, P7, P12:** por defecto solo **finalizadas**; anuladas siempre fuera; **una persona = su
  última evaluación** en el período (con «ver todas las evaluaciones» para auditoría); edad calculada en SQL; fecha =
  firma; aptitud de la evaluación; bitácora en cada PDF/exportación con sus filtros.

## 4. Mejoras propuestas (cambian o agregan funciones) — elegir
| # | Mejora | Por qué | Ronda |
|---|---|---|---|
| M1 | **Dos modos: «Interno» y «Para la empresa».** El de la empresa muestra solo lo agregado; nombres y diagnósticos únicamente de quien autorizó (`aut_*`), el resto como «Empleado 1, 2…»; si un grupo tiene menos de 5 personas, se muestra «< 5» (evita reidentificar) | P10: protege al centro y al paciente | 2 |
| M2 | **Umbrales y pesos configurables** (PA, IMC, % para recomendaciones, pesos del índice) en Configuraciones › Evaluación médica, compartidos con Evaluación | P6 | 2 |
| M3 | **Enfermedades por CIE-10** de la evaluación (además de las casillas), agrupadas por capítulo; top 10 | P8 | 1 |
| M4 | **Estudios pendientes completos:** laboratorio, imagen, audiometría, espirometría, visión y toxicológico | P9 | 1 |
| M5 | **Recomendaciones editables** antes de exportar/enviar (el médico ajusta, quita o agrega; queda guardado con el reporte) | Hoy dice «revisar con criterio clínico», pero no se puede | 2 |
| M6 | **Médico responsable y firma:** elegir quién firma al descargar (firma y sello del módulo Médicos) + **QR de verificación** del reporte | Hoy sale sin médico | 2 |
| M7 | **Tendencia en el tiempo:** índice por trimestre de la misma empresa y «vs. período anterior» en cada KPI | Para ver si el programa de salud funciona | 3 |
| M8 | **Comparar empresas** (índice, % referidos, hábitos) — solo en modo interno | Para el centro, no se comparte | 3 |
| M9 | **Exportar el listado a Excel** (con bitácora) | El CRM no lo tiene | 2 |
| M10 | **Enviar a la empresa** con el PDF adjunto, plantilla y registro en «Correos enviados» (une con empresas-2) | Hoy está en `empresa-correo.js` | 2 |
| M11 | **Pacientes prioritarios accionables:** «Crear tarea de seguimiento», «Agendar cita con el especialista» y «Marcar atendido» | Que la lista no quede solo informativa | 3 |
| M12 | **Accesibilidad de las gráficas:** cada una con su tabla de datos (botón «Ver datos») y colores que se distinguen en daltonismo | Kit y auditoría | 1 |
| M13 | **Hábitos y actividad con su detalle** (cigarrillos/día, frecuencia de alcohol) cuando la evaluación lo trae | Más útil para el programa de bienestar | 3 |
| M14 | **Eco IA (al final del plan):** resumen narrativo del reporte para la empresa, siempre revisado por el médico | Plan de Eco | Eco |

## 5. Rondas propuestas (cada una completa antes de la siguiente)
1. **reporte-salud-1 — paridad + optimización:** todo lo del §1 con el kit (filtros, índice, distribución, cobertura,
   8 gráficas, prioritarios con filtro, recomendaciones, enfermedades, medicamentos, listado), O1–O6, M3, M4, M12, PDF
   en el navegador igual al de mPDF (carta) y el enlace desde Empresas (sin abrir el CRM).
2. **reporte-salud-2 — empresa y firma:** M1, M2, M5, M6, M9, M10 (junto con empresas-2).
3. **reporte-salud-3 — análisis:** M7, M8, M11, M13.

## 6. Decisiones que necesito de Carlos
- **D1.** ¿Por defecto solo finalizadas y una persona = su última evaluación? *(recomendado: sí)*
- **D2.** Para el reporte a la empresa, ¿anonimizar a quien no autorizó (M1)? *(recomendado: sí, es lo que pide la ley)*
- **D3.** ¿Umbral mínimo de 5 personas para mostrar un porcentaje en el modo empresa? *(recomendado: 5)*
- **D4.** ¿Qué mejoras entran y en qué orden? (marca M1–M14)
- **D5.** ¿El índice de salud sigue con los pesos 100/75/45/15 o se ajusta?

## Seguridad (lista de `docs/seguridad.md`)
- `conAuth('puede_ver_reporte_salud')` en la vista; `puede_descargar_reporte_salud` en PDF y Excel; bitácora con filtros.
- Modo «Para la empresa» nunca muestra datos de quien no autorizó; el modo interno no se puede enviar por correo.

## reporte-salud-1 · hecho (21-nov-2026)
**Paridad con el CRM** (`/reporte-salud`, permiso `puede_ver_reporte_salud`):
- Filtros: empresa, desde/hasta, períodos rápidos (Este mes, Últimos 3 meses, Este año, Todo), sexo, edad desde/hasta y
  estado; fichas que se quitan con un toque y «Limpiar todo». Van en la URL (se puede compartir el enlace).
- Estado de salud del personal: índice de salud empresarial (pesos 100/75/45/15) con su escala, personal evaluado con la
  distribución por clasificación, cobertura de la plantilla, urgentes, en seguimiento y con estudios pendientes (atajos).
- Análisis gráfico: las 8 gráficas del CRM (distribución, enfermedades, sexo, edad, IMC, presión, actividad física y hábitos).
- Pacientes prioritarios con filtro Todos/Urgentes/Seguimiento, motivos, acción recomendada y «Ver evaluación completa».
- Recomendaciones automáticas, enfermedades detectadas y medicamentos más usados (aproximado).
- Listado de pacientes con búsqueda, filtro por clasificación y por estudios pendientes, hábitos, estudios, clasificación y aptitud.
- Descargar PDF (`puede_descargar_reporte_salud`): carta, membrete, resumen, índice, gráficas, prioritarios,
  recomendaciones, enfermedades, medicamentos y listado, con el filtro aplicado y «Página X de Y».
- Empresas (lista, ficha y menú de cada empresa) abren el reporte de Ecognia, no el del CRM.

**Optimizaciones y correcciones:** O1 una sola consulta con solo las columnas necesarias (`reporte-salud/consulta.ts`),
O2 listado paginado y con búsqueda en el servidor (25 por página), O3 reglas en `packages/shared/src/reporte-salud*.ts`,
O4 PDF en el navegador (sin `preparar_pdf` ni sesión), O5 caché de 60 s que se vacía al guardar, reabrir o borrar
evaluaciones, y O6: solo firmadas por defecto, anuladas nunca, una persona = su última evaluación del período (con
«todas las evaluaciones» para auditoría), la edad se filtra en SQL (sin fecha de nacimiento no pasa), fecha = firma,
aptitud de la evaluación y la bitácora de cada PDF con sus filtros.

**Mejoras de esta ronda:** M3 diagnósticos CIE-10 (10 más frecuentes, con su capítulo), M4 estudios pendientes completos
(los 14 del CRM, el toxicológico, los resultados de las pruebas de la evaluación y los estudios complementarios que
recomendó el médico) y M12 cada gráfica con «Ver datos» (tabla accesible) y colores Okabe-Ito (se distinguen con daltonismo).

**Queda para reporte-salud-2** (junto con empresas-2): «Enviar a la empresa» (M10), modo «Para la empresa» con datos
anonimizados de quien no autorizó y mínimo de 5 (M1, D2, D3), umbrales y pesos configurables (M2), recomendaciones
editables (M5), médico que firma con QR (M6) y Excel (M9). Probado en local con 30 evaluaciones ficticias: carga en 0,6 s,
PDF de 6 hojas, sin scroll horizontal a 280 y 375 px, claro y oscuro; `auditar-kit` 90 % sin ✗ (el ⚠ es la tabla de
«Ver datos», que es una tabla de datos accesible, no una lista).

## reporte-salud-2 · hecho (21-nov-2026)
- **M1 modo «Para la empresa»** (D2, D3): interruptor Interno / Para la empresa. Quien no autorizó los estudios sale como
  «Empleado N» (sin edad, sexo, diagnóstico, hábitos ni estudios; aptitud solo si la autorizó); prioritarios solo los
  autorizados («N más sin autorización»); CIE-10, capítulos y medicamentos con menos del mínimo no salen; conteos de 1 a
  mínimo−1 como «< 5»; con menos de 5 evaluados no se descarga ni se emite. `paraEmpresa` en `reporte-salud-empresa.ts`.
- **M2 umbrales y pesos** (⋯ › «Umbrales y pesos del reporte», permiso `puede_cfg_evaluaciones`): PA, IMC, % de las
  recomendaciones, pesos del índice (D5: 100/75/45/15) y el mínimo. Se guardan en `sistema.configuracion` (`rs_umbrales`).
- **M5 + M6 emitir reporte**: el médico revisa o edita las recomendaciones (hasta 12), elige quién firma (firma y sello de
  Médicos) y se emite con código `RS-AAAA-NNNNN` y **QR** que valida en `/validar/reporte-salud` (pública, 20 consultas
  cada 10 min por IP; muestra vigente/anulado, empresa, evaluados, índice y médico). Tabla `ocupacional.reportes_salud`
  (migración **031**). Lista «Reportes emitidos» con descargar, enviar y anular (con motivo). El PDF se vuelve a armar con
  lo guardado.
- **M9 Excel** del listado (⋯ › «Exportar el listado a Excel»), en la bitácora; en modo empresa, anonimizado.
- **M10 enviar a la empresa** (solo reportes emitidos en modo empresa, no anulados, de una sola empresa): plantillas de
  correo de empresas, PDF adjunto, copia a la clínica, guardar el correo en la empresa y «Correos enviados».
- **Corregido:** los umbrales guardados no se aplicaban (la configuración tipo json se leía como texto); el mismo error
  hacía que los **umbrales de Evaluación médica** nunca se aplicaran (`evaluaciones/firma.ts`). Ambos arreglados.

## reporte-salud-3 · hecho (21-nov-2026)
- **M7 tendencia**: sección «Tendencia del índice por trimestre» (8 trimestres que terminan en «hasta» o hoy, mismo
  filtro de empresa, sexo y edad; una persona por trimestre) con «Mejoró / Bajó de T… a T…». Con un período elegido, el
  pulso compara cada dato con el **período anterior** (meses completos → los mismos meses antes; si no, los mismos días):
  índice y cada clasificación en puntos porcentuales (verde si mejora, rojo si empeora). En modo empresa, un trimestre o
  período con menos del mínimo no se muestra. `GET /api/reporte-salud/tendencia`.
- **M8 comparar empresas** (⋯ › «Comparar empresas», solo modo interno y con «Ver empresas»): índice, % referidos, % sin
  tratamiento, tabaco, alcohol, sedentarismo y estudios pendientes por empresa, de la peor a la mejor; tocar una fila
  filtra el reporte por esa empresa. `GET /api/reporte-salud/comparar` (rechaza el modo empresa).
- **M11 prioritarios accionables** (solo modo interno): «Crear tarea» (Tareas, categoría seguimiento, con el paciente,
  motivos y acción; urgente = prioridad alta a 2 días, si no 7; una por evaluación), «Agendar cita» (abre la Agenda con el
  paciente) y «Marcar atendido» con nota / «Deshacer atendido»; los atendidos van al final con quién y cuándo. Tabla
  `ocupacional.rs_seguimiento` (migración **032**), en la bitácora. Permisos: `puede_ver_tareas`, `puede_crear_citas`,
  `puede_ver_evaluaciones`.
- **M13 hábitos con su detalle**: sección «Hábitos y actividad física» con lo que cada persona declaró (cigarrillos al día,
  frecuencia…) agrupado y contado, y la actividad física; en modo empresa, los detalles de menos del mínimo no salen.
- Pendiente para Eco: M14 (resumen narrativo). El PDF no lleva la tendencia ni la comparación (son de análisis interno).

## Parte B · M0 a M7 (26-dic-2026, hilo «Pasar Evaluaciones, Reporte de salud y Empresas por las 8 fases»)
- **M0:** capturas «antes» (390 y 1440, claro y oscuro) y `medir.cjs`: listo en 14 552 ms y 2 289 KB.
- **M1:** todo con piezas del kit y Tailwind (`clases.ts`); se borró `reporte-salud.css`. Filtros en `BarraLista` con
  chips, pulso con `Resumen`, tablas con `Tabla` y su columna «Acciones», modales con `Campo`, `Seleccion`, `CampoNumero`
  y `CampoArea`. Se arreglaron las clases rotas `ev-emp__*` del modal de envío. Carpeta fuera del CSS inicial
  (`@source not`); `Emitidos`, `ModalEnviarRs` y la validación pública cargan `modulos-propios.css` porque también se
  abren desde la ficha de la empresa.
- **M2:** las gráficas son las del kit (2D · 3D y burbuja); «Ver datos» abre la tabla accesible.
- **M4:** gráficas y los 4 modales se bajan al abrirlos; refresco cada 2 min con «Actualizado hace…». Medido de nuevo:
  **listo en 4 338 ms y 738 KB** (antes 14 552 ms y 2 289 KB), sin saltos.
- **M6:** 390 y 1440 px en claro y oscuro sin desborde ni errores de consola; espaciado revisado por `guardian-espaciado`.
- **Fallas de `probador-botones` (26-dic), corregidas:** «Umbrales» guardaba otro valor sin avisar si un campo quedaba
  vacío o fuera de rango; ahora cada campo marca su rango y no se guarda hasta corregirlo. El correo de fábrica del
  envío hablaba de evaluaciones: ahora habla del reporte.
