import { ESP } from './clasesPaneles';
import { useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Panel, Vacio, abrirMenu, hace, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_ESPERA, enviar, listaEspera, type EnEspera } from './api';
import '@/kit/estilos/modulos/agenda.css';
import '@/kit/estilos/modulos/historia.css';

/**
 * Lista de espera (agenda-r12 del CRM): quién quiere un hueco antes, con su preferencia. Agendar abre la cita con sus
 * datos y la marca como agendada; también contactado / descartar. Antes vivía en el panel lateral; ahora es un panel aparte.
 */
const PREF: Record<string, string> = { cualquiera: 'Cualquier hora', manana: 'Mañana', tarde: 'Tarde' };
const VACIO = { nombre: '', telefono: '', email: '', estudio: '', medico_id: '', preferencia: 'cualquiera', notas: '' };
interface Props { abierto: boolean; op: OpcionesAgenda; onCerrar: () => void; agendar: (e: EnEspera) => void }

export function ListaEspera({ abierto, op, onCerrar, agendar }: Props) {
  const { datos, error } = useConsulta(CLAVE_ESPERA, listaEspera, { activa: abierto, cadaMs: 60_000 });
  const [form, setForm] = useState<typeof VACIO | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const estado = async (e: EnEspera, est: string) => { try { toast('ok', (await enviar('espera_estado', { id: e.id, estado: est })).msg); } catch (x) { toast('error', (x as Error).message); } };
  const guardar = async () => {
    if (!form) return;
    setOcupado(true);
    try { toast('ok', (await enviar('espera_guardar', { ...form, medico_id: Number(form.medico_id) || null })).msg); setForm(null); }
    catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  const c = (k: keyof typeof VACIO, ph: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input className="ck-input" placeholder={ph} aria-label={ph} value={form?.[k] ?? ''} onChange={(e) => setForm((a) => a && { ...a, [k]: e.target.value })} {...extra} />;
  const ls = datos ?? [];
  return (
    <Panel abierto={abierto} onCerrar={onCerrar} antetitulo="Agenda" iconoAntetitulo="hourglass" nombre="Lista de espera"
      meta={<span>{ls.length} persona{ls.length === 1 ? '' : 's'} esperando un hueco</span>}
      pie={!form && op.perm.crear ? <Boton variante="primary" icono="user-plus" onClick={() => setForm(VACIO)}>Agregar a la lista</Boton> : undefined}>
      {form && (
        <section className={ESP.form}>
          <div className="ck-grid">{c('nombre', 'Nombre y apellido *', { maxLength: 160, autoFocus: true })}{c('telefono', 'Teléfono', { inputMode: 'tel', maxLength: 30 })}
            {c('email', 'Correo', { type: 'email', maxLength: 160 })}{c('estudio', 'Estudio que necesita', { list: 'agEstudiosList', maxLength: 255 })}</div>
          <div className="ck-grid">
            <select className="ck-select" aria-label="Médico" value={form.medico_id} onChange={(e) => setForm({ ...form, medico_id: e.target.value })}>
              <option value="">Cualquier médico</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{m.titulo} {m.nombre} {m.apellido}</option>)}</select>
            <select className="ck-select" aria-label="Preferencia" value={form.preferencia} onChange={(e) => setForm({ ...form, preferencia: e.target.value })}>
              {Object.entries(PREF).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </div>
          {c('notas', 'Notas (opcional)', { maxLength: 500 })}
          <div className={ESP.acciones}><Boton onClick={() => setForm(null)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>
        </section>
      )}
      {error && !datos ? <p className="hc-err">{error}</p> : !ls.length && !form ? (
        <Vacio icono="hourglass" titulo="Nadie en espera" detalle="Cuando un paciente quiera un hueco antes, agrégalo aquí o marca «lista de espera» al agendar su cita." />
      ) : (
        <ul className={ESP.lista}>
          {ls.map((e) => (
            <li key={e.id} className={ESP.item}>
              <div className={ESP.texto}>
                <b>{e.nombre}{e.estado === 'contactado' && <span className={ESP.contactado}> · contactado</span>}</b>
                <small>{[e.estudio, e.medico, PREF[e.preferencia]].filter(Boolean).join(' · ')}</small>
                <small>{[e.cita_fecha && `Tiene cita el ${e.cita_fecha.slice(0, 16)}`, e.creado && `en espera desde ${hace(e.creado)}`, e.estado === 'contactado' && 'contactado'].filter(Boolean).join(' · ')}</small>
                {e.notas && <small className="ck-muted">{e.notas}</small>}
              </div>
              <div className={ESP.botones}>
                {op.perm.crear && <Boton variante="soft" tamano="sm" icono="calendar-plus" onClick={() => agendar(e)}>Agendar</Boton>}
                <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                  !!e.telefono && { ico: 'phone', txt: `Llamar · ${e.telefono}`, href: `tel:${e.telefono}` },
                  e.estado !== 'contactado' && { ico: 'phone', txt: 'Marcar como contactado', fn: () => void estado(e, 'contactado') },
                  e.estado === 'contactado' && { ico: 'rotate-ccw', txt: 'Volver a «esperando»', fn: () => void estado(e, 'esperando') },
                  { ico: 'x', txt: 'Quitar de la lista', fn: () => void estado(e, 'descartado'), danger: true },
                ])} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="ck-hint"><Icono n="info" /> Los avisos automáticos cuando se libera un hueco llegan con los recordatorios.</p>
    </Panel>
  );
}
