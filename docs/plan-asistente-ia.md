# Plan del asistente IA autónomo de Ecognia («Eco»)

> Pedido de Carlos: **es el módulo más importante y se construye al final**, cuando todos los módulos estén migrados (sus
> herramientas salen de los servicios de cada módulo). Este documento es el esquema de desarrollo: qué hará, cómo se arma,
> con qué controles y en qué orden. No hay código todavía.
> Eco es el **ECOMEDICC AI CORE**: después de Eco va el último módulo, Communication Hub (`docs/plan-communication-hub.md`),
> que le agrega sus herramientas de comunicación, campañas y automatización (Ollama, Redis, BullMQ y un scheduler).
> **Modo Jarvis** (Carlos, 21-nov-2026): Eco como IA propia, local y autónoma (modelo local, memoria a largo plazo, voz
> local, skills y autonomía con control): [`plan-eco-jarvis.md`](plan-eco-jarvis.md).

## 1 · Qué es Eco

Un asistente que **conoce el CRM por dentro** (sus módulos, sus datos, sus reglas y su código) y que trabaja en cuatro frentes:

| Frente | Qué hace | Ejemplos |
|---|---|---|
| **Asistente del equipo** (dentro del CRM) | Responde, explica, busca y prepara trabajo | «¿Quién no vino hoy?», «saldo de Ana Pérez», «prepárame la factura de esta cita», «enséñame a crear un certificado» |
| **Atención al paciente** (fuera del CRM) | Habla con pacientes por **WhatsApp, SMS, correo y llamadas** | Confirmar o mover citas, recordatorios, resultados listos, preguntas frecuentes, encuestas |
| **Marketing** | Campañas segmentadas por correo, WhatsApp y SMS | Chequeos anuales, pacientes inactivos, campañas de empresas (salud ocupacional) |
| **Centinela del sistema** | Diagnostica, vigila la seguridad y propone mejoras | Chequeo diario, errores del servidor, permisos raros, dependencias vulnerables, PR con la corrección en GitHub |

Hoy el CRM PHP ya tiene la base (`includes/eco/`): un **cerebro local sin IA** que elige «herramientas» de solo lectura
por módulo (`datos-*.php`), la guía de uso, el saludo, la voz y el **chequeo del sistema**. Todo eso se conserva y se
amplía; nada se pierde (regla de migración).

## 2 · Principios (no negociables)

1. **Eco nunca hace más de lo que puede hacer la persona que lo usa.** Cada herramienta lleva su permiso `puede_*`; la API
   lo comprueba antes de ejecutarla, igual que en los endpoints. El superadministrador ve todo.
2. **Leer es libre; cambiar algo se confirma.** Toda acción que guarde, envíe, cobre, firme o borre pasa por una
   confirmación humana (botón «Sí, hazlo») salvo las tareas de bajo riesgo que Carlos autorice en una lista (por ejemplo,
   recordatorios de cita ya programados). Borrar datos clínicos: nunca.
3. **Todo queda en la bitácora**: quién pidió, qué herramienta, con qué datos, qué resultado, cuánto costó. Se ve en «Ver logs».
4. **Datos de pacientes: lo mínimo necesario.** Eco solo recibe los datos que la herramienta devuelve para esa pregunta,
   nunca la base completa. Mensajes a pacientes solo con su consentimiento y con opción de darse de baja
   (Ley 172-13 de protección de datos de República Dominicana).
5. **Las claves solo en el servidor** (`.env.production`): la web nunca llama a la IA ni a los proveedores de mensajería.
6. **Sin código de la IA en producción sin revisión**: en GitHub, Eco abre *issues* y *pull requests*; **una persona aprueba y
   fusiona**. Eco nunca fusiona ni despliega solo.

## 3 · Arquitectura

```
                 ┌───────────── Web (React) ─────────────┐
                 │ Esfera de Eco · chat · voz · tarjetas │
                 └───────────────┬───────────────────────┘
                                 │  /api/eco/*  (conAuth + permiso)
┌────────────────────────────────▼─────────────────────────────────────┐
│ API Next.js · servicio «eco»                                          │
│  1. Cerebro local (sin IA, gratis): preguntas frecuentes y consultas   │
│     directas, como hoy. Si responde, no se llama a la IA.              │
│  2. Agente con herramientas (Claude, SDK oficial @anthropic-ai/sdk):   │
│     bucle de herramientas con aprobación en cada turno (Tool Runner).  │
│  3. Registro de herramientas: cada módulo publica las suyas            │
│     (modulos/<m>/eco.ts) desde su propio servicio, con permiso,        │
│     esquema estricto y nivel de riesgo (leer / proponer / actuar).     │
│  4. Bitácora, costos, límites por usuario y por día.                   │
└──────┬──────────────────────┬──────────────────────┬─────────────────┘
       │                      │                      │
  MySQL del CRM        Canales externos        Trabajos de fondo
  (por los servicios   WhatsApp · SMS ·        (programados): chequeo,
   de cada módulo)     correo · llamadas       seguridad, campañas,
                       (webhooks de entrada    centinela de GitHub
                        y salida)
```

- **Dónde corre la IA:** desde la API (`apps/api`), con el SDK oficial de Anthropic para TypeScript. Las conversaciones con
  el equipo y con pacientes usan el **bucle propio con el Tool Runner**: así las herramientas ejecutan en nuestro servidor,
  contra nuestra base, con nuestros permisos, y cada turno puede pedir aprobación.
- **Trabajos largos y programados** (revisión nocturna del código, auditoría de seguridad, informes): se evalúa **Managed
  Agents** de Anthropic (agente con espacio de trabajo propio, ejecución programada y credenciales guardadas en una bóveda)
  para no mantener un programador de tareas propio. Si no conviene, un trabajo programado en el servidor con el mismo bucle.
- **Herramientas como MCP:** el registro de herramientas se expone también como **servidor MCP** interno, para que los
  trabajos de fondo y otras integraciones usen exactamente las mismas herramientas y permisos.

## 4 · Modelos (decisión de Carlos en cada ruta)

| Ruta | Modelo propuesto | Por qué |
|---|---|---|
| Asistente del equipo, centinela, campañas | **Claude Opus 5.5** (`claude-opus-5-5`) | El más capaz de uso general; pensamiento adaptativo; 1M de contexto |
| **Local (modo Jarvis)**: todo lo que lleve datos de pacientes, si Carlos lo decide | Modelo abierto en servidor propio (Ollama; familia Qwen u otro según pruebas) | Los datos no salen del centro; ver `plan-eco-jarvis.md` |
| Respuestas rápidas a pacientes, clasificar mensajes entrantes | Opus 5.5 con esfuerzo bajo, o Sonnet 5.5 / Haiku 5.5 si Carlos lo decide por costo | Se mide primero con pruebas reales antes de cambiar de modelo |

- **Pensamiento adaptativo** y nivel de **esfuerzo** por ruta (`low` para chat y clasificación; `high` para diagnóstico).
- **Respaldo ante rechazos** activado (parámetro `fallbacks` del servidor) para que una respuesta bloqueada por los filtros
  de seguridad no deje al paciente sin respuesta.
- **Caché de instrucciones** (*prompt caching*): el «manual del CRM» y la lista de herramientas van primero y fijos, para que
  cada pregunta cueste mucho menos. **Presupuestos de tareas** (*task budgets*) en los trabajos largos.
- El cerebro local sigue atendiendo lo simple **sin costo**; la IA solo entra cuando hace falta.

## 5 · Herramientas por módulo (el corazón de Eco)

Cada módulo migrado publica sus herramientas en `apps/api/src/modulos/<m>/eco.ts`, reutilizando su servicio (nada de
consultas propias de Eco, igual que ya decía el flujo de migración):

| Nivel | Qué puede hacer | Ejemplos | Confirmación |
|---|---|---|---|
| **Leer** | Consultar y contar | citas del día, saldo, estudios pendientes, completitud del expediente | No |
| **Proponer** | Preparar algo sin guardarlo | borrador de factura, mensaje para el paciente, cita sugerida | La persona revisa y guarda |
| **Actuar** | Guardar / enviar | agendar, mover cita, enviar recordatorio, crear tarea | **Sí**, salvo la lista autorizada |
| **Vedado** | — | borrar datos clínicos, cambiar permisos, tocar claves, firmar documentos médicos | Nunca |

Cada herramienta: nombre, descripción clara, esquema estricto (`strict: true`), permiso `puede_*`, nivel, y prueba propia.

**Lector de cédula y pasaporte con Eco (pedido de Carlos, 22-nov-2026):** hoy la lectura es local (Tesseract + MRZ con
dígitos de control + código de barras, `apps/web/src/modulos/pacientes/lector/`). Cuando Eco exista, si la lectura local
deja campos dudosos, se ofrece «Pedirle a Eco que lo lea»: la imagen recortada va al modelo con visión (con aviso al usuario
y nunca guardada), Eco devuelve los campos en JSON estricto y el formulario sigue marcando «Verifica» lo que no cuadre con
los dígitos de control. Nivel **Proponer**: nada se registra sin que la persona lo revise. Con el modelo local (modo
Jarvis) la imagen no sale del servidor.

**Eco en Empresas (pedido de Carlos, 9-dic-2026; antes empresas-7b del `plan-empresas.md` §8):** se construye cuando
Eco exista, con las herramientas de `apps/api/src/modulos/empresas/eco.ts` y los mismos permisos de cada sección de la
ficha de la empresa:
1. **Resumen ejecutivo** (Leer, fase E1): 5–8 líneas con las cifras que ya calcula la ficha (empleados, cobertura, aptos,
   restricciones, vencidos y por vencer, última jornada, lo atendido sin facturar, facturado, saldo y vencido) y 2–3
   acciones sugeridas («12 vencen este mes: agenda una jornada»).
2. **Riesgos de salud del grupo** (Leer, E1): solo agregados (restricciones, aptitud por área y cargo, puestos de riesgo sin
   evaluación al día), nunca nombres, cédulas ni datos clínicos de una persona; con el permiso del reporte de salud.
3. **Borrador de cotización** (Proponer, E2): líneas según los empleados sin evaluación o por vencer, los tipos de examen y
   el tarifario; abre «Cotizar» ya lleno para revisar y guardar.
4. **Borrador del correo de cobro** (Proponer, E2): mensaje según el saldo, la antigüedad y los recordatorios anteriores,
   dentro de «Recordar el cobro»; lo envía la persona.
A la IA van solo agregados y cifras; cada uso queda en la bitácora; sin IA configurada, los botones no aparecen.

## 6 · Canales con pacientes

| Canal | Proveedor (a elegir) | Notas |
|---|---|---|
| **WhatsApp** | WhatsApp Business Cloud API (Meta) o Twilio | Plantillas aprobadas para mensajes iniciados por la clínica; ventana de 24 h para conversar |
| **SMS** | Twilio u operador local | Recordatorios y confirmaciones cortas |
| **Correo y marketing** | Resend o Amazon SES | Plantillas con la marca Ecognia; baja con un clic |
| **Llamadas de voz** | Twilio Voice + voz sintética (por ejemplo ElevenLabs) | Confirmar citas, avisos; pasa a una persona cuando hace falta |

- **Recepcionista IA por WhatsApp** (pedido de Carlos, 21-nov-2026): esquema completo, adaptación al centro médico y
  decisiones pendientes en [`plan-recepcionista-ia.md`](plan-recepcionista-ia.md). Se construye en la fase E3.
- Cada mensaje entrante entra por un **webhook** firmado → se identifica al paciente → Eco responde con las herramientas de
  nivel «leer» y «proponer»; lo que cambie algo (mover una cita) se confirma con el paciente y queda en la bitácora.
- **Horario, idioma y tono** configurables en Configuraciones › IA y APIs (ya existe la personalidad de Eco).
- **Siempre se puede hablar con una persona**: Eco pasa la conversación al equipo con el resumen.

## 7 · Centinela del sistema (diagnóstico, seguridad y mejoras)

1. **Chequeo diario** (lo que hoy hace `chequeo.php`, ampliado): base de datos, tablas, errores de la API y de la web,
   tiempos de respuesta, colas de mensajes, certificados y vencimientos.
2. **Seguridad**: permisos fuera de lo normal, accesos raros, sesiones sospechosas, dependencias con fallas conocidas
   (`npm audit`), encabezados de seguridad, intentos de acceso fallidos. Avisa al superadministrador.
3. **Código en GitHub** (con una GitHub App de permisos mínimos): lee el repositorio, abre *issues* con lo que encuentra y
   *pull requests* con la corrección propuesta y sus pruebas. **Nunca fusiona**; Carlos revisa.
4. **Informe semanal**: qué se arregló, qué falta, costos de la IA, uso por módulo.

## 8 · Fases de desarrollo (al final de la migración)

| Fase | Entrega | Requisito |
|---|---|---|
| **E0 · Base** | Servicio `eco` en la API, registro de herramientas, permisos, bitácora, costos, límites; migración del cerebro local, la guía, el saludo y la voz del CRM | Módulos migrados |
| **E1 · Asistente del equipo** | Chat y voz en el CRM con herramientas de **leer**; respuestas con tarjetas y gráficas del kit | E0 |
| **E2 · Acciones con confirmación** | Herramientas de **proponer** y **actuar** (agendar, recordatorios, borradores de factura) | E1 + pruebas |
| **E3 · Canales** | WhatsApp, SMS y correo con pacientes (entrada y salida), consentimiento y baja | Proveedores elegidos y claves en el servidor |
| **E4 · Llamadas de voz** | Confirmaciones y avisos por llamada, paso a una persona | E3 |
| **E5 · Centinela** | Chequeo diario, seguridad, GitHub (*issues* y PR), informe semanal | E0 |
| **E6 · Marketing** | Campañas segmentadas, plantillas, métricas de apertura y respuesta | E3 |
| **J0–J6 · Modo Jarvis** | Modelo local, memoria (`pgvector`), voz local, skills, autonomía con control y módulo Eco completo | Ver `plan-eco-jarvis.md` §6 (van junto a E0–E7) |
| **E7 · Calidad continua** | Conjunto de pruebas (preguntas reales con su respuesta correcta), medición de costo por tarea, ajuste de esfuerzo y modelos | Cada fase lo usa desde E1 |

## 9 · Calidad, costos y control

- **Pruebas antes de cada cambio**: un conjunto de preguntas reales (sin datos de pacientes) con lo que Eco debe responder o
  hacer; nada se publica si empeora.
- **Costos visibles**: tablero con gasto por día, por módulo y por canal; tope mensual configurable; aviso al 80 %.
- **Interruptor general** en Configuraciones para apagar Eco (o un canal) al instante.

## 10 · Decisiones pendientes de Carlos

1. Proveedores de WhatsApp, SMS, correo y voz (y quién paga cada cuenta).
2. Qué acciones puede hacer Eco **sin** confirmación (lista de bajo riesgo).
3. Tope de gasto mensual de la IA y modelos por ruta (después de medir).
4. Si los trabajos de fondo van en Managed Agents de Anthropic o en el servidor propio.
5. Textos de consentimiento para mensajes y llamadas a pacientes.
6. Modo Jarvis: equipo local, rutas locales vs. nube, voz y automatizaciones autorizadas (`plan-eco-jarvis.md` §7).
