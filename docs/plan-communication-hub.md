# Plan de ECOMEDICC Communication Hub + integración con ECOMEDICC AI CORE

> Pedido de Carlos (18/11/2026): **se hace al final**, después de terminar la migración de todos los módulos y de construir la
> IA del CRM (`docs/plan-asistente-ia.md`). Communication Hub es el **último módulo**. Este documento guarda el pedido
> completo y cómo encaja con lo que ya existe. No hay código todavía.

## Cómo encaja con lo que ya está decidido

| Pedido | En Ecognia |
|---|---|
| ECOMEDICC AI CORE (IA central única) | Es **Eco** (`docs/plan-asistente-ia.md`). No se crea una segunda IA: Communication Hub le aporta herramientas. |
| Backend Node.js | La API actual (`apps/api`, Next sobre Node). Los servicios nuevos (IA, colas, scheduler) se agregan como procesos Node aparte cuando haga falta, sin duplicar lo que la API ya hace. |
| Base de datos del CRM | **PostgreSQL** (`docs/postgres/plan.md`). Tablas nuevas solo con migraciones `sql/pg/NNN-*.sql` (esquema `comunicacion`): campañas, plantillas, automatizaciones, envíos, colas, consentimientos y auditoría. Nada de pacientes, citas, documentos ni facturación duplicados. |
| Correo, WhatsApp, avisos ya existentes | Se reutilizan y se amplían: `modulos/agenda/avisos/canales` (correo SMTP y WhatsApp), los envíos de recetas, certificados y médico-legales. Todo envío del CRM pasa a registrarse en el Hub. |
| Permisos | Los mismos `puede_*` (`seguridad.usuario_permisos`); se agregan los del Hub. La IA respeta los permisos de quien pregunta. |
| Diseño | Kit de Ecognia (`apps/web/src/kit/`), pestañas liquid, claro/oscuro, celular/tablet/escritorio. Sin menús ni paneles paralelos. |

## Responsabilidades de cada componente (no se mezclan)

| Componente | Responsabilidad |
|---|---|
| Ollama | Pensar, interpretar y generar respuestas |
| Node.js | Conectar y ejecutar operaciones |
| Redis | Coordinar y mantener estados de procesos |
| BullMQ | Procesar tareas y colas |
| Scheduler | Ejecutar tareas en fechas y horarios (America/Santo_Domingo) |
| React | Mostrar la interfaz al usuario |
| Base de datos | Conservar la información oficial del CRM |

---

## Pedido completo (texto de Carlos)

### 1. Contexto general
ECOMEDICC es un CRM médico integral (PHP) en migración a React y JavaScript. Áreas: pacientes y expedientes, agenda y citas,
estudios y servicios, informes y resultados, certificados, facturación y cobros, finanzas y administración, inventario y
almacén, usuarios y permisos, estadísticas y reportes, otros módulos administrativos.

Este proyecto es el **último módulo**: ECOMEDICC COMMUNICATION HUB. **ECOMEDICC no tendrá una IA exclusiva para este módulo:
tendrá una IA central y autónoma que conocerá e interactuará con todos los módulos.** Communication Hub se integra con esa IA
y aporta sus capacidades de comunicación, marketing y automatización. No desarrollar una IA duplicada ni una arquitectura que
fragmente el conocimiento del sistema.

### 2. ECOMEDICC AI CORE
Cerebro de todo el CRM, servicio independiente del frontend, con acceso controlado a los módulos mediante APIs y herramientas.

- **A. Conocimiento integral**: pacientes, agenda, citas, informes, estudios, facturación, ingresos y gastos, cuentas
  pendientes, inventario, compras y movimientos, estadísticas, comunicaciones, automatizaciones.
- **B. Asistente administrativo**: preguntas en lenguaje natural («¿Cuánto hemos producido este mes?», «¿Cuánto tenemos
  pendiente de cobrar?», «¿Citas de mañana?», «¿Pacientes con citas sin confirmar?», «¿Estudios más realizados?», «¿Productos
  bajo el mínimo?», «¿Gastos pendientes?», «¿Pacientes nuevos esta semana?»). Respuestas de consultas reales y actualizadas.
- **C. Guía de navegación**: «¿Dónde registro una cita?», «Llévame a inventario», «¿Dónde están las cuentas por cobrar?»,
  «Quiero generar un certificado», «Abre el historial de este paciente». Navegar directo respetando permisos.
- **D. Análisis financiero**: ingresos, gastos, producción mensual, cuentas por cobrar y por pagar, comparaciones, alertas,
  proyecciones. **Diferenciar producción, facturación, cobros y beneficios.**
- **E. Inventario**: existencias, agotados, próximos a agotarse, movimientos, compras, consumo, alertas de reposición.
- **F. Citas**: disponibilidad, pendientes, confirmar estados y organizar la agenda con las reglas y permisos existentes.
- **G. Automatización**: interpretar instrucciones, proponer acciones, programar procesos y supervisarlos. Operaciones
  sensibles con autorización humana.

### 3. Infraestructura
- **Ollama** (https://ollama.com/): modelos locales para lenguaje natural, asistencia, análisis, mensajes, campañas,
  instrucciones y uso de herramientas. **Cambiar de modelo sin tocar los módulos.**
- **Node.js** (https://nodejs.org/): API central de IA, comunicación con React, acceso controlado a módulos, herramientas,
  conexión con Ollama, proveedores externos, automatizaciones. Reutilizar el backend actual cuando convenga.
- **Redis**: colas, estados temporales y coordinación.
- **BullMQ** (https://bullmq.io/): colas de envío, campañas, trabajos programados, reintentos, errores, lotes, prioridades,
  prevención de duplicados.
- **Scheduler independiente**: persistente, ejecuta aunque el CRM esté cerrado; no depende de React ni de Ollama; zona
  horaria America/Santo_Domingo.
- **Base de datos**: reutilizar la del CRM; solo tablas nuevas para campañas, plantillas, automatizaciones, colas, registros
  y auditoría.

### 4. Communication Hub
- **A. Email marketing**: campañas, envíos individuales y masivos, editor visual HTML, plantillas, variables dinámicas,
  programación, recurrentes, seguimiento de entregas, aperturas y clics cuando estén disponibles.
- **B. WhatsApp** (WhatsApp Business Cloud API): individuales, campañas masivas autorizadas, plantillas oficiales,
  promociones, recordatorios y confirmaciones de citas, documentos disponibles, archivos seguros, historial y estados.
  Respetar políticas y ventanas de mensajería. La conversación entrante la atiende la **Recepcionista IA** de Eco
  ([`plan-recepcionista-ia.md`](plan-recepcionista-ia.md)); el Hub guarda los mensajes, las plantillas y la bandeja de supervisión.
- **C. SMS**: proveedores configurables, campañas, recordatorios, confirmaciones, notificaciones, control de costos, historial.
- **D. Plantillas centralizadas**: email, WhatsApp, SMS, promociones, notificaciones, documentos, resultados, certificados;
  editor, vista previa, duplicar, editar, categorías, variables.
- **E. Envío de documentos**: informes de sonografía, resultados, certificados, facturas, recibos, PDF; control de
  destinatarios, permisos, enlaces temporales, trazabilidad y registro de entrega.
- **F. Segmentación**: criterios administrativos y de comunicación autorizados, listas dinámicas y segmentos. **No usar
  información clínica sensible para campañas comerciales sin autorización y fundamento legal.**

### 5. Motor de automatización (24 horas)
Programar fecha y hora, frecuencia, repetición, días, zona horaria, canal, destinatarios, plantilla, condiciones, límites y
horarios permitidos. Ejemplos: recordatorio 24 h antes, confirmación de citas, documento disponible, campañas programadas,
cumpleaños, seguimientos administrativos, campañas especiales. Cada automatización con estado, próxima ejecución, historial,
resultados y errores. Debe seguir funcionando con el CRM cerrado, sin navegador, sin usuarios y con Ollama caído.

### 6. Integración con AI CORE
La IA controla las funciones autorizadas del Hub mediante herramientas y APIs: «Crea una campaña para promocionar
sonografías», «Prepara una campaña de Doppler vascular», «Muéstrame los mensajes programados», «¿Cuántos correos enviamos
este mes?», «¿Cuántos WhatsApp se entregaron?», «¿Qué campañas funcionaron mejor?», «Programa los recordatorios de mañana»,
«Prepara una plantilla para informes médicos», «Pausa las campañas promocionales». Permisos y confirmaciones antes de
campañas masivas o acciones sensibles. **El modelo nunca accede directo a la base de datos.**

### 7. Dashboard
Campañas activas y programadas, mensajes enviados, entregas, errores, estadísticas, próximos envíos, automatizaciones
activas, estado de proveedores, actividad.

### 8. Seguridad
Roles y permisos, auditoría, protección de credenciales, cifrado de datos sensibles, consentimiento, exclusión de campañas,
duplicados, límites de velocidad, errores, acceso seguro a documentos, **separar comunicaciones asistenciales y comerciales**.
La IA respeta los permisos del usuario; nadie sin permiso consulta información financiera, clínica o administrativa por la IA.

### 9. Interfaz
Profesional, coherente con ECOMEDICC, sin CRM paralelo, sin duplicar menús ni funciones, sin botones decorativos: cada
función conectada a su proceso real.

### 10. Plan de implementación
Antes: analizar el repositorio, módulos, backend y base, arquitectura React, APIs; documentar cómo AI CORE accede a cada
módulo; diseñar la integración; identificar dependencias e infraestructura.

| Etapa | Contenido |
|---|---|
| 1 | Arquitectura de integración con AI CORE y los módulos |
| 2 | Comunicación: email, WhatsApp, SMS y envío de documentos |
| 3 | Administrador y editor de plantillas |
| 4 | Automatización: Redis, BullMQ y Scheduler |
| 5 | Herramientas del Hub dentro de la IA central |
| 6 | Dashboard y estadísticas |
| 7 | Seguridad y pruebas (permisos, persistencia, errores, recuperación) |

### 11. Condiciones finales
No hacer una segunda IA; no duplicar la base; no romper módulos; **no simular conexiones ni envíos**; no dejar funciones sin
implementar; no depender del navegador ni de Ollama para tareas programadas; ninguna acción autónoma sin autorización;
documentar instalación y configuración de cada servicio.

**Resultado final:** una IA central que conoce todos los módulos y asiste en administración, finanzas, agenda, inventario,
pacientes y comunicaciones; Communication Hub como último módulo con todas las herramientas de comunicación y automatización.
