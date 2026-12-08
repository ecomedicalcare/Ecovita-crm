# Plan · Consulta de cédula en la Junta Central Electoral (JCE)

Pedido de Carlos (8-dic-2026): al escanear un documento o escribir la cédula de un paciente, que se carguen sus datos.

## Por qué no se puede hoy
- La JCE **no tiene una API pública** de cédulas. Los datos del maestro de cedulados son personales y los protege la
  **Ley 172-13**. El acceso se da a instituciones por **convenio**: lo pide la clínica como empresa, con su RNC y su
  propósito; la JCE fija las condiciones y los costos y entrega las credenciales y la especificación del servicio.
- No se usan servicios de terceros que «venden» consultas de cédula: muchos copian datos sin autorización y expondrían a
  la clínica a sanciones (Ley 172-13).

## Pasos
| # | Paso | Estado |
|---|---|---|
| jce-0 | **Redactar la carta a la JCE** pidiendo el servicio de consulta y verificación de identidad para el registro de pacientes (propósito, datos que se piden, medidas de seguridad, consentimiento del paciente y bitácora). Revisión con `asesor-legal` (Ley 172-13) | ⏳ pendiente (Carlos, 8-dic: «déjalo en el plan») |
| jce-1 | **Configuración lista** en Configuraciones › Contactos › «Junta Central Electoral»: interruptor, dirección del servicio, usuario y clave (la clave es secreta: nunca viaja a la pantalla ni a la bitácora) | ✅ 8-dic |
| jce-2 | **Punto de consulta en la API** `GET /api/pacientes/jce?cedula=`: pide «Registrar pacientes», valida la cédula por su dígito verificador, limita a 30 consultas cada 10 minutos por usuario y deja cada consulta en la bitácora. Hasta que haya convenio responde que el servicio no está conectado | ✅ 8-dic |
| jce-3 | Con el convenio y la especificación de la JCE: completar el adaptador (`apps/api/src/lib/jce.ts`) con el formato real y probarlo | espera el convenio |
| jce-4 | Pantalla: en Pacientes (nuevo paciente y lector de documentos), «Buscar en la JCE» al escribir o escanear la cédula, con el consentimiento del paciente; antes, si el paciente ya existe en Ecognia, se ofrece su ficha | se diseña y se le muestra a Carlos cuando exista el convenio |

## Reglas
- Solo se piden los datos necesarios para registrar al paciente (nombre, apellidos, fecha de nacimiento, sexo). La foto
  no se guarda sin consentimiento expreso.
- Cada consulta queda en la bitácora (usuario, cédula enmascarada y resultado). Los datos que devuelve la JCE no se
  guardan si el paciente no se registra.
- La clave del servicio se guarda como secreto de la configuración (igual que la contraseña SMTP: nunca vuelve a la
  pantalla ni a la bitácora); nunca en el repositorio.
