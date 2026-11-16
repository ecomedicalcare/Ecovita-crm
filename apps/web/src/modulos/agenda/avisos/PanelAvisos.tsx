import { useEffect, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, Panel, PestanasGoo, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_AVISOS, avisos, enviar, type Disparo } from '../api';
import { Plantillas } from './Plantillas';

/**
 * Avisos y recordatorios (Configuración › Notificaciones del CRM + el botón «Auto-recordatorios» de la Agenda):
 * esquema de recordatorios programados, qué eventos avisan al paciente, plantillas de correo / SMS / WhatsApp y el estado
 * de los canales. El interruptor «Envíos automáticos de Ecognia» queda APAGADO hasta el corte: mientras el CRM PHP siga en
 * uso, sus tareas programadas son las que envían (si no, cada paciente recibiría dos recordatorios).
 */
const EVENTOS: [string, string][] = [
  ['send_confirmation', 'SMS de confirmación al agendar'], ['send_cancellation', 'Aviso al cancelar (correo y SMS)'],
  ['send_thank_you', 'Agradecimiento al completar (correo y SMS)'], ['send_noshow', 'Correo cortés al marcar «no se presentó»'],
  ['send_sms', 'Canal SMS activo (Twilio)'], ['reminder_only_confirmed', 'Recordar solo citas confirmadas'], ['notify_admin_reminder_email', 'Copia de cada recordatorio al administrador'],
];
const CANAL: Record<string, string> = { email: 'Correo', whatsapp: 'WhatsApp', sms: 'SMS' };
interface Props { abierto: boolean; op: OpcionesAgenda; onCerrar: () => void }

export function PanelAvisos({ abierto, op, onCerrar }: Props) {
  const { datos, error } = useConsulta(CLAVE_AVISOS, avisos, { activa: abierto });
  const [tab, setTab] = useState('recordatorios');
  const [esq, setEsq] = useState<Disparo[]>([]);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (datos) setEsq(datos.esquema); }, [datos]);
  const conf = op.perm.configurar;
  const guardar = async (accion: string, cuerpo: Record<string, unknown>) => {
    setOcupado(true);
    try { toast('ok', (await enviar(accion, cuerpo)).msg); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setOcupado(false); }
  };
  const interruptor = async (v: boolean) => {
    if (v) {
      const x = await confirmar({ title: '¿Encender los envíos automáticos de Ecognia?', icon: 'warning', confirmButtonText: 'Sí, ya apagué los del CRM', confirmButtonColor: '#dc2626',
        html: 'Hazlo <b>solo el día del corte</b>, después de apagar las tareas programadas del CRM PHP (cron-recordatorios-agenda). Si las dos envían, cada paciente recibirá dos recordatorios.' });
      if (!x.isConfirmed) return;
    }
    await guardar('avisos_guardar', { automaticos: v });
  };
  const fila = (i: number, c: Partial<Disparo>) => setEsq(esq.map((d, k) => (k === i ? { ...d, ...c } : d)));
  const d = datos;

  return (
    <Panel abierto={abierto} onCerrar={onCerrar} antetitulo="Agenda" iconoAntetitulo="send" nombre="Avisos y recordatorios" ancho
      meta={<span>{d ? (d.automaticos ? 'Envíos automáticos ENCENDIDOS en Ecognia' : 'Envíos automáticos apagados: los hace el CRM hasta el corte') : 'Correo, SMS y WhatsApp al paciente'}</span>}>
      {error && !d ? <p className="hc-err" role="alert">{error}</p> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : (
        <div className="ag-avi">
          <PestanasGoo activa={tab} onCambiar={setTab} etiqueta="Secciones de avisos" pestanas={[
            { valor: 'recordatorios', etiqueta: 'Recordatorios', icono: 'alarm-clock' }, { valor: 'plantillas', etiqueta: 'Plantillas', icono: 'file-text' }, { valor: 'canales', etiqueta: 'Canales', icono: 'radio' }]} />
          {tab === 'recordatorios' && (<>
            <div className={`ag-avi__corte${d.automaticos ? ' is-on' : ''}`}>
              <Icono n={d.automaticos ? 'zap' : 'circle-pause'} />
              <div><b>Envíos automáticos de Ecognia</b><small>{d.automaticos ? 'Ecognia envía los recordatorios programados. Asegúrate de que el CRM ya no lo haga.' : 'Apagados a propósito: hasta el corte los recordatorios programados los envía el CRM PHP. Los avisos por acciones hechas aquí (crear, cancelar, completar, enviar a mano) sí salen.'}</small></div>
              <Interruptor etiqueta="" aria-label="Envíos automáticos de Ecognia" checked={d.automaticos} disabled={!conf || ocupado} onChange={(e) => void interruptor(e.target.checked)} />
            </div>
            <section className="ag-avi__sec">
              <h5>Recordatorios programados <Interruptor etiqueta="Activos" checked={d.recordatorios} disabled={!conf || ocupado} onChange={(e) => void guardar('avisos_guardar', { recordatorios: e.target.checked })} /></h5>
              {esq.map((x, i) => (
                <div key={i} className="ag-avi__fila">
                  <label className="ag-avi__horas"><input className="ck-input" inputMode="numeric" aria-label="Horas antes" value={x.horas_antes} disabled={!conf}
                    onChange={(e) => fila(i, { horas_antes: Number(e.target.value.replace(/\D/g, '')) || 0 })} /><span>h antes</span></label>
                  <input className="ck-input" aria-label="Nombre del recordatorio" placeholder="Recordatorio (24h antes)" maxLength={100} value={x.etiqueta} disabled={!conf} onChange={(e) => fila(i, { etiqueta: e.target.value })} />
                  <select className="ck-select" aria-label="Canal" value={x.canal} disabled={!conf} onChange={(e) => fila(i, { canal: e.target.value as Disparo['canal'] })}>
                    {Object.entries(CANAL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  <Interruptor etiqueta="" aria-label="Activo" checked={x.activo} disabled={!conf} onChange={(e) => fila(i, { activo: e.target.checked })} />
                  {conf && <BotonIcono icono="x" etiqueta="Quitar" onClick={() => setEsq(esq.filter((_, k) => k !== i))} />}
                </div>
              ))}
              {conf && <div className="ag-avi__acts">
                <Boton variante="ghost" tamano="sm" icono="plus" disabled={esq.length >= 8} onClick={() => setEsq([...esq, { clave: `r_${Date.now().toString(36)}`, horas_antes: 1, etiqueta: '', canal: 'email', activo: true }])}>Agregar recordatorio</Boton>
                <Boton variante="primary" tamano="sm" icono="check" ocupado={ocupado} onClick={() => void guardar('avisos_guardar', { esquema: esq })}>Guardar recordatorios</Boton>
              </div>}
            </section>
            <section className="ag-avi__sec">
              <h5>Qué avisa al paciente</h5>
              <div className="ag-avi__eventos">
                {EVENTOS.map(([k, l]) => <Interruptor key={k} etiqueta={l} checked={!!d.eventos[k]} disabled={!conf || ocupado} onChange={(e) => void guardar('avisos_plantillas', { eventos: { [k]: e.target.checked } })} />)}
              </div>
            </section>
          </>)}
          {tab === 'plantillas' && <Plantillas textos={d.textos} puede={conf} guardar={(t) => guardar('avisos_plantillas', { textos: t })} ocupado={ocupado} />}
          {tab === 'canales' && (
            <section className="ag-avi__sec">
              <ul className="ag-avi__canales">
                {([['correo', 'Correo (SMTP)', 'mail'], ['sms', 'SMS (Twilio)', 'smartphone'], ['whatsapp', 'WhatsApp (WATI)', 'message-circle']] as const).map(([k, l, ico]) => {
                  const n = d.mes.filter((m) => (k === 'correo' ? m.canal === 'email' : m.canal === k));
                  return <li key={k}><Icono n={ico} /><b>{l}</b><span className={`ck-tag ${d[k] ? 'ck-tag--ok' : 'ck-tag--warn'}`}>{d[k] ? 'Configurado' : 'Sin configurar'}</span>
                    <small>Últimos 30 días: {n.filter((m) => m.estado !== 'fallido').reduce((a, m) => a + m.n, 0)} enviados{n.some((m) => m.estado === 'fallido') ? ` · ${n.filter((m) => m.estado === 'fallido').reduce((a, m) => a + m.n, 0)} no llegaron` : ''}</small></li>;
                })}
              </ul>
              <p className="ck-hint"><Icono n="shield" /> Las claves de cada servicio (SMTP, Twilio, WATI) se guardan en Configuraciones y nunca se muestran aquí.</p>
              {conf && <div className="ag-avi__acts ag-avi__resumen">
                <span><b>Resumen diario al administrador</b><small>Citas confirmadas de hoy por los canales elegidos en Configuraciones. La prueba no cuenta como el envío del día.</small></span>
                <Boton variante="ghost" tamano="sm" icono="send" ocupado={ocupado} onClick={() => void guardar('resumen_diario_prueba', {})}>Enviar de prueba ahora</Boton>
              </div>}
            </section>
          )}
        </div>
      )}
    </Panel>
  );
}
