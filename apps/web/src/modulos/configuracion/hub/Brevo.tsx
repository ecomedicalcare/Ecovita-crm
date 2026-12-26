import { useState } from 'react';
import { Boton, Icono, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Tarjeta } from '../empresa/piezas';
import * as api from '../api';
import { AYUDA } from '../clases';

/**
 * Brevo = tarjeta «cfgBrevoCard» de la pestaña SMTP del CRM: solo aparece si el host guardado es el de Brevo. Pide la API Key
 * (distinta de la clave SMTP; secreta, nunca vuelve a la pantalla) y muestra la cuota diaria que queda, con aviso si se acaba.
 */
export function Brevo() {
  const { datos: e, recargar, actualizando } = useConsulta(api.CLAVE_BREVO, api.estadoBrevo, { mantener: true });
  const [key, setKey] = useState(''), [ocupado, setOcupado] = useState(false), [hora, setHora] = useState(() => new Date());
  if (!e?.aplica) return null;
  const guardar = async () => {
    if (!key.trim()) return;
    setOcupado(true);
    try { await api.guardarSeccion('smtp', { brevo_api_key: key.trim() }); setKey(''); toast('ok', 'API Key de Brevo guardada.'); recargar(); setHora(new Date()); }
    catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  const pct = e.total ? Math.max(0, Math.min(100, ((e.restantes ?? 0) / e.total) * 100)) : null;
  const estado = e.conectado ? <span className="ck-tag ck-tag--ok">● Conectado</span> : e.error ? <span className="ck-tag ck-tag--danger">● Error</span> : <span className="ck-tag">● Sin verificar</span>;
  return (
    <Tarjeta id="cfgBrevo" icono="send" tinte="teal" titulo={<>Brevo {estado}</>} desc="Cuota diaria de envío disponible en tu cuenta de Brevo">
      {(e.sin_key || e.error) && <>
        {e.error && <p className="cfg-hub-res is-mal"><Icono n="circle-x" /><span>{e.error}</span></p>}
        <p className={AYUDA}>Pega la <b>API Key</b> de Brevo (Settings → SMTP y API → pestaña <b>API Keys</b>). Es distinta de la clave SMTP con la que se envía.</p>
        <div className="cfg-hub-probar__f">
          <input className="ck-input" type="password" value={key} placeholder="xkeysib-…" autoComplete="new-password" spellCheck={false} aria-label="API Key de Brevo" onChange={(x) => setKey(x.target.value)} />
          <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!key.trim()} onClick={() => void guardar()}>Guardar y verificar</Boton>
        </div>
      </>}
      {e.conectado && (e.sin_plan ? <p className={AYUDA}>Conectado a {e.email_cuenta}, pero la cuenta no tiene un plan de envío de correo.</p> : <>
        <div className="cfg-hub-cuota"><b>{nf(e.restantes ?? 0)}</b><span>{e.total ? `de ${nf(e.total)} correos disponibles hoy` : 'créditos de envío disponibles'} · {e.email_cuenta}</span></div>
        {pct !== null && <div className={`cfg-hub-barra${pct < 15 ? ' is-mal' : pct < 40 ? ' is-medio' : ''}`}><i style={{ width: `${pct}%` }} /></div>}
        {pct !== null && pct < 15 && <p className="cfg-hub-res is-mal"><Icono n="triangle-alert" /><span>Quedan pocos correos hoy: los avisos que pasen del límite no saldrán hasta mañana.</span></p>}
        <p className={AYUDA}>{e.plan_tipo === 'free' ? 'Plan gratis: la cuota se reinicia sola cada día. ' : ''}
          <button type="button" className="cfg-link" disabled={actualizando} onClick={() => { recargar(); setHora(new Date()); }}><Icono n="refresh-cw" /> Actualizar ahora</button>
          {' '}<small>Consultado a las {hora.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}</small></p>
      </>)}
    </Tarjeta>
  );
}
