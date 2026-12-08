import { useState } from 'react';
import { EJEMPLO_AVISO, WA_DEF } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import * as api from '../api';
import { Campo, Plantilla } from './Campos';
import { Probar } from './Probar';
import { Proveedores } from './Proveedores';

/**
 * WhatsApp Business API (Wati) = tarjeta del CRM: Tenant ID, Bearer Token (secreto), plantilla aprobada y el texto del
 * recordatorio con vista previa; «Verificar token» (getContacts de WATI) y la prueba real al número de la clínica.
 */
export function Whatsapp({ s, telefono, clinica }: { s: Seccion; telefono: string; clinica: string }) {
  const [r, setR] = useState<{ ok: boolean; txt: string } | null>(null), [ocupado, setOcupado] = useState(false);
  const verificar = async () => {
    setOcupado(true); setR(null);
    try { const x = await api.verificarWhatsapp(); setR({ ok: x.ok, txt: x.ok ? x.detalle ?? 'Conectado.' : x.error ?? 'No se pudo verificar.' }); }
    catch (e) { setR({ ok: false, txt: (e as Error).message }); } finally { setOcupado(false); }
  };
  return (
    <Tarjeta id="cfgNtWa" icono="message-circle" tinte="emerald" titulo="WhatsApp Business"
      desc={<>Proveedor principal (Wati: credenciales en Wati › <b>API Docs</b>) y hasta dos proveedores más de respaldo.</>}>
      <div className="cfg-hub-grid">
        <Campo s={s} k="whatsapp_phone_number_id" l="Tenant ID de Wati *" ph="1234567890" h="El número que aparece en la URL del endpoint de Wati, solo dígitos." />
        <Campo s={s} k="whatsapp_api_token" l="Bearer Token *" secreto h="Pégalo sin la palabra «Bearer»." />
        <Campo s={s} k="whatsapp_template_name" l="Plantilla aprobada en Wati" ph="recordatorio_cita"
          h="Obligatoria para escribir primero al paciente. Sus variables: nombre, fecha, hora, medico y estudio. Vacía = texto libre (solo dentro de las 24 h de conversación)." />
      </div>
      <div className="cfg-hub-sub">
        <Plantilla s={s} k="whatsapp_template_message" l="Mensaje de los recordatorios" def={WA_DEF} vars={['nombre', 'fecha', 'hora', 'medico', 'estudio', 'clinica']} max={1000} filas={4}
          ej={{ nombre: EJEMPLO_AVISO.nombre, fecha: '01/12/2026', hora: '9:30 AM', medico: 'Dr. Ejemplo', estudio: EJEMPLO_AVISO.estudio, clinica: clinica || 'Ecognia' }} />
      </div>
      <div className="cfg-hub-verif">
        <Boton variante="soft" icono="search" ocupado={ocupado} onClick={() => void verificar()}>Verificar token</Boton>
        {r && <p className={`cfg-hub-res${r.ok ? ' is-ok' : ' is-mal'}`} role="status"><Icono n={r.ok ? 'circle-check' : 'circle-x'} /><span>{r.txt}</span></p>}
      </div>
      <Proveedores s={s} canal="whatsapp" />
      <Probar canal="whatsapp" pide="telefono" para0={telefono} aviso="Usa lo guardado: guarda primero si cambiaste las credenciales." />
    </Tarjeta>
  );
}
