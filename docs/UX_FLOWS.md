# Recorridos · Qué hace el usuario, paso a paso

> Primero el camino y luego las pantallas. Cada recorrido tiene su prueba de punta a punta en `e2e/flujos/`. Flujo
> clínico completo y su norma: `docs/plan-flujo-clinico.md`; invariantes entre módulos: `docs/plan-auditoria-flujos.md`.

## 1. Cita → atención → cobro → factura (recepción y caja)
- Empieza en: Agenda (o «+ Crear» › Cita). Termina en: ticket o factura e-CF impresa o enviada.
1. Buscar o crear el paciente (ficha con cédula; lector de cédula opcional).
2. Crear la cita (médico, servicio, hora libre); aviso por correo o WhatsApp.
3. Llegada: «Atendido» y ticket de acceso de la visita con clave.
4. Cobrar en POS (forma de pago, seguro/ARS) → venta → factura con NCF/e-CF.
5. Entrada de caja y asiento contable automáticos; al cierre, cuadre de caja.
- Mientras carga: esqueleto de la Agenda. Si falla: aviso con «Reintentar»; nada queda a medias (transacción).
- La primera vez, sin datos: `Vacio` con «Crear cita».
- Prueba: `2-cita-cobro-factura`, `3-pos`, `4-ecf`, `5-cierre-caja`.

## 2. Estudio de imágenes → informe firmado → entrega (PACS)
- Empieza en: PACS › bandeja. Termina en: correo, WhatsApp o portal del paciente con informe e imágenes.
1. El estudio llega de la orden/cita; se suben las imágenes.
2. Collage (mosaico, cuadrícula o libre) y lado (izquierdo/derecho).
3. Informe con plantilla; firma del médico → versión fija con QR por versión.
4. Enviar: collages, todas las imágenes o solo el informe (tope de 20 MB por correo o enlace seguro).
5. El paciente lo valida en `/validar/:codigo` o lo descarga en su portal.
- Si falla: 413 «pesa mucho» → ofrecer enlace; archivo faltante → 409 con aviso.
- Prueba: `24-pacs-firma`, `25-pacs-envio-imagenes`, `22-diseno-pacs-eval`.

## 3. Consulta del médico → documentos
- Empieza en: Historia clínica del paciente. Termina en: receta, orden, certificado o médico-legal firmado.
1. Notas de evolución; 2. Recetas y órdenes con Vademécum; 3. Certificado o médico-legal con su plantilla y firma.
- Prueba: `16-motor-documentos`, `21-diseno-receta`, `23-diseno-legal`.

## 4. Reserva en línea del paciente (público)
- Empieza en: `/reservar`. Termina en: cita confirmada con boleto, .ics y «Mi cita» para cambiar o cancelar.
1. Elegir servicio; 2. día y hora libre; 3. datos y consentimiento Ley 172-13; 4. confirmación.
- Prueba: `12-reservar`, `13-reservar-pasos`.

## 5. Quincena de nómina (recursos humanos)
- Empieza en: Nómina › Quincenas. Termina en: volantes, archivo del banco, asiento y declaraciones.
1. Novedades y préstamos aprobados; 2. calcular; 3. aprobar (otra persona); 4. pagar y archivo del banco.
- Prueba: `14-nomina`, `15-honorarios`.

## 6. Entrar y salir
- Login (con 2FA si está activo) → Inicio según el perfil; recuperar contraseña; cerrar sesión revoca la cadena.
- Prueba: `1-login`, `8-llaves-acceso`, `9-acceso-externo`, `10-idor`.

## Qué falta por reforzar
1. **Recorridos sin prueba propia:** salud ocupacional (empresa → evaluaciones → reporte de salud), compras →
   inventario, y tesorería/conciliación.
2. **Estados «primera vez» y «sin conexión»** no están descritos por recorrido; revisarlos con `auditor-estados`.
3. Falta el recorrido del **paciente en el portal** de punta a punta (entrar → ver → descargar) como prueba propia.
