import { useState } from 'react';
import { Boton, Icono } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import * as api from '../api';
import { EnlaceCorreos } from '@/modulos/plantillas/correos/EnlaceCorreos';
import { Campo } from './Campos';
import { Probar } from './Probar';
import { Proveedores } from './Proveedores';
import { CAMPOS, RES_MAL, RES_OK } from '../clases';
import { SUBBLOQUE } from './clases';

/**
 * WhatsApp Business API (Wati) = tarjeta del CRM: Tenant ID, Bearer Token (secreto) y plantilla aprobada (doc-5b: el
 * texto de cada aviso se edita en Plantillas › Correos › Agenda); «Verificar token» (getContacts de WATI) y la prueba real al número de la clínica.
 */
export function Whatsapp({ s, telefono }: { s: Seccion; telefono: string; clinica: string }) {
  const [r, setR] = useState<{ ok: boolean; txt: string } | null>(null), [ocupado, setOcupado] = useState(false);
  const verificar = async () => {
    setOcupado(true); setR(null);
    try { const x = await api.verificarWhatsapp(); setR({ ok: x.ok, txt: x.ok ? x.detalle ?? 'Conectado.' : x.error ?? 'No se pudo verificar.' }); }
    catch (e) { setR({ ok: false, txt: (e as Error).message }); } finally { setOcupado(false); }
  };
  return (
    <Tarjeta id="cfgNtWa" icono="message-circle" tinte="emerald" titulo="WhatsApp Business"
      desc={<>Proveedor principal (Wati: credenciales en Wati › <b>API Docs</b>) y hasta dos proveedores más de respaldo.</>}>
      <div className={CAMPOS}>
        <Campo s={s} k="whatsapp_phone_number_id" l="Tenant ID de Wati *" ph="1234567890" h="En Wati › API Docs: el número que aparece en la URL del endpoint, solo dígitos." />
        <Campo s={s} k="whatsapp_api_token" l="Bearer Token *" secreto h="En Wati › API Docs, debajo de la URL. Pégalo sin la palabra «Bearer»." />
        <Campo s={s} k="whatsapp_template_name" l="Plantilla aprobada en Wati" ph="recordatorio_cita"
          h="Obligatoria para escribir primero al paciente. Sus variables: nombre, fecha, hora, medico y estudio. Vacía = texto libre (solo dentro de las 24 h de conversación)." />
      </div>
      <div className={SUBBLOQUE}>
        <EnlaceCorreos correo="recordatorio" texto="El texto del WhatsApp de la confirmación, el recordatorio y el cambio de cita se edita con su aviso." />
      </div>
      <div className="mt-2 mb-4 flex flex-col items-start gap-2">
        <Boton variante="soft" icono="search" ocupado={ocupado} onClick={() => void verificar()}>Verificar conexión con Wati</Boton>
        {r && <p className={r.ok ? RES_OK : RES_MAL} role="status"><Icono n={r.ok ? 'circle-check' : 'circle-x'} /><span>{r.txt}</span></p>}
      </div>
      <Proveedores s={s} canal="whatsapp" />
      <Probar canal="whatsapp" pide="telefono" para0={telefono} aviso="Usa lo guardado: guarda primero si cambiaste las credenciales." />
    </Tarjeta>
  );
}
