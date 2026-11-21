import { useEffect, useState } from 'react';
import { Alternar, Boton, Icono, Interruptor, Modal, PestanasGoo, confirmar, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import * as papi from '../api';
import { AjustesIa } from './AjustesIa';
import './retencion.css';

/**
 * Retención y recordatorios de PACS (Configuraciones › PACS del CRM, aquí mientras se migra Configuraciones):
 * - Retención: estudios viejos a la PAPELERA por fecha de firma o de estudio (con vista previa en vivo de cuántos
 *   entrarían, por año y los más viejos), opciones de cancelados / sin informe / proteger el último, lote y «correr ahora».
 * - Recordatorio diario al administrador de estudios sin informe, con los días de espera y «probar ahora».
 */
type V = Record<string, string>;
interface Previa { total: number; imagenes: number; desde: string | null; hasta: string | null; corte: string; anios: { anio: number; n: number }[]; filas: Record<string, string>[] }
interface Datos { valores: V; ultimo: { fecha: string; origen: string; movidos: number; quedan: number } | null; admin: string }
const dmy = (f: string | null) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '—');

export function AjustesPacs({ onCerrar, puedeEliminar }: { onCerrar: () => void; puedeEliminar: boolean }) {
  const [d, setD] = useState<Datos | null>(null), [v, setV] = useState<V>({}), [prev, setPrev] = useState<Previa | null>(null), [tab, setTab] = useState('retencion');
  const [ocupado, setOcupado] = useState(''), [sucio, setSucio] = useState(false);
  const cargar = () => api<Datos>('/api/pacs/ajustes', { cache: 'no-store' }).then((x) => { setD(x); setV(x.valores); setSucio(false); });
  useEffect(() => { void cargar().catch((e) => toast('error', (e as Error).message)); }, []);
  useEffect(() => {
    if (!d) return;
    const t = window.setTimeout(() => { void api<Previa>(`/api/pacs/purga_previa?${new URLSearchParams(v)}`, { cache: 'no-store' }).then(setPrev).catch(() => setPrev(null)); }, 350);
    return () => window.clearTimeout(t);
  }, [v, d]);
  const set = (k: string, x: string) => { setV((o) => ({ ...o, [k]: x })); setSucio(true); };
  const si = (k: string) => v[k] === '1';
  const guardar = async () => { setOcupado('g'); try { const r = await papi.enviar('guardar_ajustes', { valores: v }); toast('ok', r.msg ?? 'Guardado'); await cargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); } };
  const correr = async () => {
    if (!(await confirmar({ title: '¿Mover un lote a la papelera ahora?', text: `Se envían hasta ${v.pacs_purga_lote} estudios (los más viejos) a la papelera, con la configuración GUARDADA. Se pueden restaurar.`, confirmButtonText: 'Mover ahora' })).isConfirmed) return;
    setOcupado('c'); try { const r = await api<{ movidos: number; quedan: number }>('/api/pacs/purga_ejecutar', { method: 'POST', body: '{}' }); toast('ok', `${r.movidos} estudio(s) a la papelera · quedan ${r.quedan}`); papi.refrescar(); await cargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); }
  };
  const probar = async () => { setOcupado('p'); try { const r = await api<{ ok: boolean; msg: string }>('/api/pacs/probar_recordatorio', { method: 'POST', body: '{}' }); toast(r.ok ? 'ok' : 'warn', r.msg); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); } };
  const max = Math.max(1, ...(prev?.anios.map((a) => a.n) ?? [1]));
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Retención, recordatorios e IA" subtitulo="Configuraciones › PACS" icono="archive" tamano="lg"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton><Boton variante="primary" icono="save" ocupado={ocupado === 'g'} disabled={!sucio} onClick={() => void guardar()}>Guardar</Boton></>}>
      {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <div className="ck-apilado pxr">
        <PestanasGoo etiqueta="Sección" activa={tab} onCambiar={setTab} pestanas={[{ valor: 'retencion', etiqueta: 'Retención', icono: 'archive' }, { valor: 'recordatorio', etiqueta: 'Recordatorio', icono: 'alarm-clock' }, { valor: 'ia', etiqueta: 'Asistente IA', icono: 'sparkles' }]} />
        {tab === 'ia' ? <AjustesIa v={v} set={set} /> : tab === 'retencion' ? <>
          <Interruptor checked={si('pacs_purga_activa')} onChange={(e) => set('pacs_purga_activa', e.target.checked ? '1' : '0')}
            etiqueta={<>Retención automática <small className="ck-muted">· una vez al día, al abrir PACS; los estudios van a la papelera</small></>} />
          <div className="pxr__grid">
            <label className="ck-field"><span className="ck-label">Conservar</span><span className="pxr__meses"><input className="ck-input" type="number" min={12} max={240} value={v.pacs_purga_meses ?? ''} onChange={(e) => set('pacs_purga_meses', e.target.value)} /> meses</span>
              <span className="ck-chips">{[24, 36, 60, 120].map((m) => <button key={m} type="button" className={`ck-chip${v.pacs_purga_meses === String(m) ? ' is-active' : ''}`} onClick={() => set('pacs_purga_meses', String(m))}>{m / 12} años</button>)}</span></label>
            <div className="ck-field"><span className="ck-label">Contar desde</span><Alternar etiqueta="Contar desde" valor={v.pacs_purga_base ?? 'firma'} onCambiar={(x) => set('pacs_purga_base', x)}
              opciones={[{ valor: 'firma', etiqueta: 'La firma del informe' }, { valor: 'estudio', etiqueta: 'La fecha del estudio' }]} /></div>
            <label className="ck-field"><span className="ck-label">Estudios por vez</span><input className="ck-input" type="number" min={1} max={100} value={v.pacs_purga_lote ?? ''} onChange={(e) => set('pacs_purga_lote', e.target.value)} /></label>
          </div>
          <div className="pxr__ops">
            <Interruptor checked={si('pacs_purga_cancelados')} onChange={(e) => set('pacs_purga_cancelados', e.target.checked ? '1' : '0')} etiqueta="Incluir estudios cancelados" />
            <Interruptor checked={si('pacs_purga_sin_informe')} onChange={(e) => set('pacs_purga_sin_informe', e.target.checked ? '1' : '0')} etiqueta="Incluir estudios sin informe firmado" />
            <Interruptor checked={v.pacs_purga_proteger_ultimo !== '0'} onChange={(e) => set('pacs_purga_proteger_ultimo', e.target.checked ? '1' : '0')} etiqueta="Proteger el último estudio de cada paciente" />
          </div>
          <section className="pxr__prev" aria-live="polite">
            <h3><Icono n="eye" /> Con esta configuración {prev ? <>entrarían <b>{nf(prev.total)}</b> estudio(s) · {nf(prev.imagenes)} imágenes</> : '…'}</h3>
            {prev && prev.total > 0 && <>
              <p className="ck-muted">Anteriores al {dmy(prev.corte)} · del {dmy(prev.desde)} al {dmy(prev.hasta)}. Nunca entran urgentes abiertos ni estudios en proceso.</p>
              <div className="pxr__anios">{prev.anios.map((a) => <span key={a.anio} title={`${a.anio}: ${a.n}`}><i style={{ height: `${Math.max(8, (a.n / max) * 100)}%` }} /><small>{a.anio}</small></span>)}</div>
              <ul className="pxr__filas">{prev.filas.map((f) => <li key={f.id}><span className="ck-code">{f.numero}</span><span>{f.paciente}</span><small>{f.modalidad} · {f.tipo} · {dmy(f.ref ?? null)}</small></li>)}</ul></>}
          </section>
          <div className="pxr__pie">
            {d.ultimo && <small className="ck-muted">Última: {dmy(d.ultimo.fecha)} ({d.ultimo.origen}) · {d.ultimo.movidos} movido(s), quedaban {d.ultimo.quedan}</small>}
            {puedeEliminar && <Boton variante="danger-ghost" icono="archive" ocupado={ocupado === 'c'} disabled={sucio || !prev?.total} onClick={() => void correr()} title={sucio ? 'Guarda primero los cambios' : ''}>Mover un lote ahora</Boton>}
          </div>
        </> : <>
          <Interruptor checked={si('pacs_recordatorio_activo')} onChange={(e) => set('pacs_recordatorio_activo', e.target.checked ? '1' : '0')}
            etiqueta={<>Recordatorio diario de estudios sin informe <small className="ck-muted">· al correo del administrador</small></>} />
          <label className="ck-field pxr__dias"><span className="ck-label">Avisar cuando un estudio lleve más de</span><span className="pxr__meses"><input className="ck-input" type="number" min={1} max={60}
            value={v.pacs_recordatorio_dias ?? ''} onChange={(e) => set('pacs_recordatorio_dias', e.target.value)} /> día(s) sin informe firmado</span></label>
          <p className="ck-hint"><Icono n="mail" /> Se envía a <b>{d.admin || 'sin correo configurado'}</b> (Configuraciones › Correo). Urgentes primero. Mientras el CRM siga en uso, lo envía el CRM.</p>
          <div><Boton variante="soft" icono="send" ocupado={ocupado === 'p'} onClick={() => void probar()}>Enviar uno ahora (prueba)</Boton></div>
        </>}
      </div>}
    </Modal>
  );
}
