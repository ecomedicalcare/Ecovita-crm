# Conversaciones (eco-8b)

Carlos, 26-dic-2026: «si quiero que conteste por whatsapp y no se si se puede hacer que conteste por instagram». Eligió «Directo con Meta».

## Qué hace
- **La misma recepcionista de `/reservar`** contesta por WhatsApp e Instagram con reglas propias, sin IA. Se presenta como asistente
  automática, no da consejos médicos ni datos de nadie y trata de usted.
- **Reservar:** enseña horas libres y manda el enlace `/reservar?item=&fecha=&hora=`, que abre «Sus datos» con el turno elegido. Los
  datos del paciente nunca se piden en el chat.
- **Emergencias:** manda al 911 siempre, aunque la conversación la lleve una persona, y avisa a la clínica.
- **Una persona:** si el paciente la pide, la recepcionista se calla 12 horas y le llega la tarea a quien atiende los avisos.
- **Bandeja `/conversaciones`:** por contestar y todas, buscar, leer, contestar, «Contestar yo», «Devolver a la recepcionista» y
  «Marcar atendida». Se escribe hasta 24 horas después del último mensaje del paciente (regla de Meta).
- **Conectar:** Configuraciones › Asistente IA › Recepcionista. Apagados de fábrica; solo el superadministrador. El token se comprueba
  con Meta antes de encender.

## Reglas
- Permiso `puede_atender_conversaciones` para leer y contestar; el administrador no lo trae de fábrica.
- Entra solo lo firmado por Meta (`X-Hub-Signature-256`). Token y clave secreta cifrados; nunca vuelven a la pantalla.
- Un mensaje repetido no se contesta dos veces. Más de 30 por hora, el tope del mes o más de 10 minutos de atraso: se calla y espera la clínica.
- Fotos, notas de voz y documentos no se descargan: solo queda anotado que llegaron.
- Se borra todo a los 90 días.

## Costos (Meta, 26-dic-2026)
WhatsApp: 1,000 mensajes gratis al mes por número y después US$0.0113 cada uno en RD. Instagram: sin costo.

## Piezas
`apps/api/src/modulos/conversaciones/`, `api/publico/meta`, `api/conversaciones/[accion]`, tablas `sistema.conversaciones` y
`sistema.conversacion_mensajes` (migración 163), web `modulos/conversaciones/` y `configuracion/eco/Canales.tsx`. Pruebas:
`eco-8b-conversaciones.test.ts` y flujo 65 (Meta de mentira en 127.0.0.1:4800).

## Falta
Probar con cuentas reales. En Instagram, comprobar si Meta exige su revisión de la app para contestar a personas que no tienen un rol en ella.
