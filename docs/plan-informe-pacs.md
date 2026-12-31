# Plan del informe de PACS: hoja única, plantillas con campos, asistente de IA y mapa vascular unificado

> Pedido de Carlos (21-dic-2026): el informe en **un solo contenedor** con los títulos ya puestos y campos para llenar
> como en las plantillas; botones como los de Word; medidas en mm **y** cm; optimizar las plantillas de PACS; un
> **asistente de IA experto con memoria**; y el **mapeo arterial y venoso unificado**, por etapas. Estado: **aprobado**
> (Carlos, 21-dic-2026: «Aprobar lo recomendado», E1–E9 como en la columna «Recomendado»).

## 1. Lo que hacen los sistemas de radiología modernos (investigación)

- **Una hoja con secciones fijas.** El perfil MRRT de IHE separa los datos del estudio del cuerpo, y el cuerpo va por
  secciones con título (RSNA RadReport).
- **Campos dentro del texto:** texto, número y lista de opciones con una por defecto (plantillas RadReport; estudios en
  PMC4570901 y Applied Radiology).
- **Navegación con Tab** entre campos, saltando los ya llenos, y una lista de los que faltan (PowerScribe One).
- **Datos que se llenan solos** (edad, estudio, fecha) y plantilla «Normal» por defecto (PowerScribe, eRAD RIS).
- **Aviso de lo incompleto antes de firmar**, lo que más se echa de menos en muchos sistemas (PMC4570901).

## 2. Parte A · Hoja única del informe

### A1. Cómo se ve
- Un solo contenedor con la hoja (tamaño carta) y los 4 títulos fijos: Técnica, Hallazgos*, Impresión* y
  Recomendaciones. Los títulos no se borran ni se editan; se escribe debajo de cada uno.
- Índice a la izquierda con los campos que faltan por sección y una barra de avance; en celular, un botón «Secciones».
- Recomendaciones vacías no salen en el PDF.

### A2. Barra de herramientas (como Word)
| Grupo | Botones |
|---|---|
| Historial | Deshacer (Ctrl+Z), Rehacer (Ctrl+Y) |
| Letra | Fuente, tamaño, **A+** / **A−** (Ctrl+Shift+> y <), negrita, cursiva, subrayado, tachado, superíndice, subíndice |
| Mayúsculas | Menú **Aa**: Tipo oración, minúsculas, MAYÚSCULAS, Cada Palabra, aLTERNAR (Shift+F3 rota sin abrir) |
| Color | Color de letra y resaltado (muestras + personalizado; contraste AA en el PDF) |
| Párrafo | Alinear, viñetas, numeración, sangría, **interlineado** (1,0 · 1,15 · 1,5 · 2,0) y **espacio antes y después del párrafo** |
| Formato | **Copiar formato** (brocha; doble clic la deja fija), **Borrar formato** |
| Insertar | Tabla, símbolos médicos (± ° × µ ≤ ≥ →), **＋ Campo**, **＋ Dato del estudio**, **/ Frases** |
| Herramientas | Buscar y reemplazar, contador de palabras, pantalla completa |

En celular la barra muestra lo básico y el resto va en ⋯ (botones de 48 px).

### A3. Campos
| Tipo | Ejemplo | Detalles |
|---|---|---|
| Lista | tamaño **normal ▾** | Opciones, una por defecto, «Escribir otro…» |
| Número con unidad | **4.5 cm ▾** | Unidades por campo: **mm, cm**, ml, cm/s, m/s, s, %, °; cambiar mm↔cm convierte el valor; rango por unidad con aviso si se sale |
| Medida 3D | **4.5 × 1.5 × 1.4 cm** | Calcula el **volumen** (× 0,523) como dato automático |
| Texto corto | «12 MHz» | Largo máximo |
| Dato del estudio | **42 años** | Paciente, edad, sexo, lado, fecha, indicación, médico solicitante: se llenan solos |

- Ámbar = falta llenar; subrayado = llenado; gris = dato automático. **Tab / Shift+Tab** saltan entre los que faltan.
- Antes de firmar, aviso con los campos vacíos (se puede firmar igual tras confirmar, salvo las secciones obligatorias).
- **Al firmar, los campos se vuelven texto normal:** la versión firmada queda fija y el PDF no cambia de formato.

### A4. Por dentro
- Se mantiene el guardado en 4 secciones (`SECCIONES_INFORME`): **no hay migración de base de datos**; PDF, versiones,
  QR, IA, envíos y plantillas actuales siguen igual.
- Editor **TipTap** (ya está en el motor de documentos, carga perezosa): títulos como nodos que no se borran y campos
  como nodos dentro del texto. Quill queda solo donde ya está (Notas, Médico-legales) hasta su propia ronda.
- Los campos se guardan como `<span data-campo='{…}'>` validado con Zod en `packages/shared`; el saneador de la API
  admite solo ese atributo.

## 3. Parte B · Plantillas de PACS optimizadas

- **Mismo editor que el informe** (lo que se ve en la plantilla es lo que sale en el informe).
- **Constructor de campos:** panel lateral para el campo elegido: tipo, opciones y la de por defecto, unidades permitidas
  (mm/cm…), rango, obligatorio y texto de ayuda.
- **Frases rápidas** por sección y por modalidad: al escribir «/» se abren (p. ej. «/quiste», «/adenopatía»), con sus
  campos. Se administran en Plantillas › Frases.
- **Variantes** normal / patológica ligadas (pasar de una a otra conserva lo ya llenado).
- **Vista previa con datos ficticios**, versiones de la plantilla con «Restaurar», duplicar, activar o desactivar, y
  estadísticas de uso.
- Las plantillas actuales siguen funcionando: son texto sin campos y se les pueden agregar campos cuando se editen.

## 4. Parte C · Asistente de IA del informe

### C1. Qué hace
| Modo | Ejemplo | Resultado |
|---|---|---|
| **Redactar** | «Dame una ecografía de tiroides normal» | Informe completo en las 4 secciones **con campos**: las medidas quedan en ámbar; nunca inventa números |
| **Con hallazgo** | «Nódulo sólido hipoecoico de 1,2 cm en LD, más alto que ancho» | Frases de hallazgo, impresión y recomendación; calcula **TI-RADS** con la calculadora de `shared` y cita el criterio |
| **Revisar** | «Revisa mi informe» | Lado que no coincide, medidas que no cuadran con la impresión, falta de seguimiento, contradicciones, ortografía |
| **Explicar / buscar** | «¿Qué dice TI-RADS para TR4 de 1,8 cm?» | Respuesta corta con su fuente de la biblioteca |

Todo llega como propuesta con **«Ver cambios»** antes de **«Insertar en el informe»**; lo insertado queda marcado
hasta que el médico lo revisa. La IA **nunca firma** ni guarda sola (nivel «Proponer» de `plan-asistente-ia.md`).

### C2. Memoria (para que siempre sepa qué se busca)
1. **Instrucciones de experto fijas:** radiólogo ecografista que redacta en español de República Dominicana, con la
   estructura de 4 secciones, los campos y las reglas de seguridad. Van primero y en caché, así cada pregunta cuesta menos.
2. **Memoria de la clínica y de cada médico:** estilo (breve o detallado), unidades preferidas (cm o mm), frases
   habituales, clasificaciones que usa. Visible y editable en «Lo que recuerdo»; se aprende de lo que el médico acepta,
   **solo con su confirmación**.
3. **Biblioteca:** las plantillas y frases propias más guías curadas (TI-RADS, BI-RADS, O-RADS, LI-RADS, criterios
   vasculares SVS/AVF y SRU). Se busca en ella antes de responder y la respuesta cita la fuente.
4. **Contexto del estudio:** modalidad, tipo, lado, edad, sexo, indicación y lo ya escrito. **Sin nombre ni cédula.**
5. **Casos parecidos** (fase posterior): informes firmados de la clínica, anonimizados, como ejemplos de estilo.

### C3. Proveedores
- Un adaptador común en la API con **Claude** (por defecto), **ChatGPT** y **Gemini**; proveedor, modelo y clave en
  Configuraciones › IA y APIs (ya existen Claude y Gemini; se agrega OpenAI). Más adelante, modelo local (Eco Jarvis).
- Las claves solo en el servidor; bitácora de cada pedido con costo; límite diario por usuario (ya existe en pacs-4c).

### C4. Calidad antes de usarlo en serio
- **Banco de 30 casos de prueba** por tipo de estudio (normales y con hallazgo) con la respuesta esperada; cada cambio de
  modelo o de instrucciones se mide contra ese banco antes de activarlo.

## 5. Parte D · Mapa vascular unificado (reemplaza §C6 de `plan-pacs-completo.md`)

- **Un solo motor para arterial y venoso:** un catálogo de segmentos donde cada vaso dice su sistema (arterial o venoso),
  región y lado. Un estudio puede ser arterial, venoso o **ambos** en la misma pantalla y el mismo informe.
- **Recorrido sistemático por etapas:** región → lado → sistema → segmento, de proximal a distal. Ejemplo en miembros
  inferiores: 1 Venoso profundo · 2 Venoso superficial · 3 Perforantes · 4 Arterial · 5 Índice tobillo-brazo (opcional)
  · 6 Conclusión por lado. Cada etapa tiene «Resto de la etapa normal», su avance y atajos (N normal, ↓ siguiente, D/I lado).
- **Un solo dibujo por región** con arterias y venas en capas (Arterial / Venoso / Ambos); leyenda solo con lo que aparece.
- Hallazgos, cálculos (SVS/AVF, cociente de VPS, SRU 2003, ITB) y cobro aparte siguen como en `plan-pacs-completo.md` §C3–C5.
- «Pasar al informe» llena los **campos** de la hoja única (Parte A), por etapa y por lado.
- **Decisiones de Carlos sobre la maqueta (22-dic-2026, «Aprobar lo recomendado»):**
  - **M1:** vasos sin hallazgo en neutro (arterias en trazo oscuro fino, venas en trazo claro grueso); el color queda
    solo para los hallazgos.
  - **M2:** en las regiones por lado, todas las etapas del derecho y después las del izquierdo.
  - **M3:** en miembros inferiores, venoso primero y arterial después; las etapas que no aplican se saltan.
  - **M4:** la capa apagada queda tenue para orientarse.

| Ronda | Qué |
|---|---|
| map-0 | Maquetas del recorrido y del dibujo por región; Carlos decide (hecha: `docs/maquetas/mapa-vascular.html`) |
| map-1 | Base unificada: catálogo arterial + venoso, etapas, cálculos con pruebas, servicio en Ítems |
| map-2 | Miembros inferiores arterial + venoso. **map-2a** (22-dic-2026): pestaña, recorrido, dibujo y «Pasar al informe». **map-2b** (22-dic-2026): pieza del dibujo en la hoja impresa y el correo, y el mapeo agregado «Por facturar» en Caja y Agenda, sin entregar hasta cobrarlo |
| map-3 | Cuello: carotídeo, vertebral y yugular. **Hecha** (22-dic-2026): dibujo de la maqueta, SRU 2003 en la carótida interna, grosor íntima-media, robo de la subclavia, informe y hoja impresa |
| map-4 | Miembros superiores arterial + venoso y mapeo para fístula. **Hecha** (22-dic-2026): dibujo de los brazos, paso «Fístula» por lado con puntos (diámetro, torniquete, profundidad), criterios KDOQI 2019 y acceso propuesto, informe y hoja impresa |
| map-5 | Abdomen: aorta e ilíacas, renales, portal y hepáticas, pélvico; cierre con auditores. **Hecha** (22-dic-2026): dibujo del abdomen, paso «Diámetros» (SVS 2018), renal por VPS y cociente, mesentéricas (Moneta), hipertensión portal, congestión pélvica, informe y hoja impresa |

## 5b. map-6 · El mapeo va con su Doppler (Carlos, 31-dic-2026: «Procede»)

El mapeo no es un examen aparte: es el mismo Doppler con un protocolo extendido, en la misma sesión, y su mapa va en el
informe de ese Doppler.

| | Decisión |
|---|---|
| D1 | Dos informes (uno por Doppler, cada uno con su mapa); entregarlos juntos va en una ronda aparte |
| D2 | El mapeo se vende por sistema (arterial, venoso o ambos) y por región |
| D3 | Si se cobró el mapeo y no hay mapa, la firma solo avisa (nunca se traba por cobro) |

- Ítems › Estudio vascular: el Doppler dice región y sistema; el mapeo, su región (`mapeo_region`) y sistema.
- Factura y Agenda: cada unidad de mapeo se pega a un Doppler de su región y sistema compatible (`lineas.linea_padre_id`);
  sin él no se emite ni se agenda, salvo el mapeo agregado «Por facturar».
- PACS: el mapa se habilita solo en el estudio de ese Doppler y empieza con los sistemas cobrados. Las facturas de antes
  (sin ningún mapeo pegado) siguen como antes.
- map-6b (hecha, 31-dic-2026): «Descargar los informes del día en un PDF» en el estudio (el correo ya los mandaba
  juntos, cada uno con su PDF y su huella) y el tiempo del mapeo se suma al de su Doppler en la Agenda.

## 6. Decisiones de Carlos (21-dic-2026: «Aprobar lo recomendado»)

| | Pregunta | Recomendado |
|---|---|---|
| E1 | ¿Hoja única con títulos fijos y campos (§2)? | Sí |
| E2 | ¿Barra de herramientas del §A2? | Sí, completa |
| E3 | ¿Unidades por campo con conversión mm↔cm y volumen automático? | Sí |
| E4 | ¿Firmar con campos vacíos tras confirmar (salvo secciones obligatorias)? | Sí |
| E5 | ¿Editor TipTap para informe y plantillas? | Sí |
| E6 | ¿Proveedor por defecto del asistente? | Claude, con ChatGPT y Gemini como opción |
| E7 | ¿La memoria aprende solo con confirmación del médico? | Sí |
| E8 | ¿Casos parecidos con informes firmados anonimizados? | Sí, en una fase posterior |
| E9 | ¿Mapa vascular unificado por etapas, en el orden de §5? | Sí |

## 7. Orden de rondas

| Ronda | Qué |
|---|---|
| inf-1 | Formato de campos y unidades en `shared`, conversión hoja ↔ 4 secciones, saneador y pruebas |
| inf-2 | Hoja única en el informe: TipTap, títulos fijos, barra completa, índice y Tab |
| inf-3 | Plantillas: mismo editor, constructor de campos, variantes, vista previa y versiones |
| inf-4 | Frases rápidas «/», aviso antes de firmar, campos a texto al firmar, e2e |
| ia-inf-1 | Adaptador de proveedores (Claude, ChatGPT, Gemini), instrucciones de experto y banco de casos |
| ia-inf-2 | Panel del asistente: Redactar, Con hallazgo y Revisar, con «Ver cambios» |
| ia-inf-3 | Memoria «Lo que recuerdo» y biblioteca con citas |
| ia-inf-4 | Casos parecidos anonimizados y medición contra el banco |
| map-0 … map-5 | Mapa vascular unificado (§5) |

Cada ronda en su rama `modulo/<clave>` con PR, `npm run verificar`, Tailwind y kit, y las capturas para Carlos.
