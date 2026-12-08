import { useState } from 'react';
import { EJEMPLO_AVISO, SMS_DEF } from '@ecovita/shared';
import { Alternar } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import { Campo, Plantilla } from './Campos';
import { Probar } from './Probar';
import { Proveedores } from './Proveedores';

/**
 * SMS (Twilio) = tarjeta «SMS (Twilio)» de la pestaña Notificaciones del CRM: Account SID, Auth Token (ahora secreto:
 * nunca se muestra), número de origen, el texto de cada estado (Confirmada / Cancelada / Completada) con su vista previa
 * y cuántos SMS cobra cada uno, y la prueba real.
 */
const EST: { valor: keyof typeof SMS_DEF; etiqueta: string }[] = [{ valor: 'confirmada', etiqueta: 'Confirmada' }, { valor: 'cancelada', etiqueta: 'Cancelada' }, { valor: 'completada', etiqueta: 'Completada' }];

export function Sms({ s, clinica }: { s: Seccion; clinica: string }) {
  const [est, setEst] = useState<keyof typeof SMS_DEF>('confirmada');
  const [k, def] = SMS_DEF[est];
  return (
    <Tarjeta id="cfgNtSms" icono="smartphone" tinte="teal" titulo="SMS" desc="Proveedor principal (Twilio), el texto de cada mensaje por estado y hasta dos proveedores más de respaldo">
      <div className="cfg-hub-grid">
        <Campo s={s} k="twilio_account_sid" l="Account SID *" ph="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" />
        <Campo s={s} k="twilio_auth_token" l="Auth Token *" secreto />
        <Campo s={s} k="twilio_from_number" l="Número de origen" ph="+18095551234" h="Un número comprado o verificado en tu cuenta Twilio." />
      </div>
      <div className="cfg-hub-sub">
        <Alternar etiqueta="Mensaje del estado" valor={est} onCambiar={(v) => setEst(v as keyof typeof SMS_DEF)} opciones={EST} />
        <Plantilla key={k} s={s} k={k} l={`Mensaje SMS · cita ${est}`} def={def} vars={['nombre', 'fecha', 'hora', 'estudio', 'clinica']} max={480} sms
          ej={{ nombre: EJEMPLO_AVISO.nombre, fecha: '01/12/2026', hora: '9:30 AM', estudio: EJEMPLO_AVISO.estudio, clinica: clinica || 'Ecognia' }} />
        <small className="cfg-hint">Los SMS se cobran por bloques de unos 160 caracteres: procura ser breve.</small>
      </div>
      <Proveedores s={s} canal="sms" />
      <Probar canal="sms" pide="telefono" aviso="Usa lo guardado: guarda primero si cambiaste las credenciales." />
    </Tarjeta>
  );
}
