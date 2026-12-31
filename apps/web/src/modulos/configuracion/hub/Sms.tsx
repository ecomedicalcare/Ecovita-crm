import { EnlaceCorreos } from '@/modulos/plantillas/correos/EnlaceCorreos';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import { Campo } from './Campos';
import { Probar } from './Probar';
import { Proveedores } from './Proveedores';
import { CAMPOS } from '../clases';
import { SUBBLOQUE } from './clases';
import { TWILIO } from './claves';

/**
 * SMS (Twilio) = tarjeta «SMS (Twilio)» de la pestaña Notificaciones del CRM: Account SID, Auth Token (ahora secreto:
 * nunca se muestra), número de origen y la prueba real. doc-5b: el texto de cada SMS se edita con su aviso en
 * Plantillas › Correos › Agenda.
 */
export function Sms({ s }: { s: Seccion; clinica: string }) {
  return (
    <Tarjeta id="cfgNtSms" icono="smartphone" tinte="teal" titulo="SMS" desc="Proveedor principal (Twilio) y hasta dos proveedores más de respaldo">
      <div className={CAMPOS}>
        <Campo s={s} k="twilio_account_sid" l="Account SID *" ph="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" h={TWILIO} />
        <Campo s={s} k="twilio_auth_token" l="Auth Token *" secreto h={TWILIO} />
        <Campo s={s} k="twilio_from_number" l="Número de origen" ph="+18095551234" h="Un número comprado o verificado en tu cuenta Twilio." />
      </div>
      <div className={SUBBLOQUE}>
        <EnlaceCorreos correo="confirmacion" texto="El texto de cada SMS se edita junto con su aviso de la Agenda." />
      </div>
      <Proveedores s={s} canal="sms" />
      <Probar canal="sms" pide="telefono" aviso="Usa lo guardado: guarda primero si cambiaste las credenciales." />
    </Tarjeta>
  );
}
