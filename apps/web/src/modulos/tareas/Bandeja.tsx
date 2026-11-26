import { useState } from 'react';
import type { BandejaTareas, EstadoBandeja, Tarea } from '@ecovita/shared';
import { Icono, Vacio, toast } from '@/kit';
import { enviar } from './api';
import type { Motor } from './semana/Calendario';
import '@/kit/estilos/modulos/agenda.css';
import '@/kit/estilos/modulos/tareas.css';

/**
 * La bandeja del CRM (aside #trBand de tareas.php): Vencidas, Hoy, Sin hora y Hechas con su número; cada tarea se marca
 * hecha con el círculo, se abre con un toque y se arrastra al calendario para darle día y hora (el calendario marca dónde
 * cae). Las que se repiten crean la siguiente al marcarlas hechas.
 */
export const TABS: [EstadoBandeja, string][] = [['vencidas', 'Vencidas'], ['hoy', 'Hoy'], ['sinhora', 'Sin hora'], ['completadas', 'Hechas']];
const VACIO: Record<string, string> = { vencidas: 'No hay tareas vencidas.', hoy: 'Nada pendiente para hoy.', sinhora: 'No hay tareas sin hora.', completadas: 'Todavía no hay tareas hechas.' };
const CAT: Record<string, string> = { general: 'var(--tr-c-general)', llamada: 'var(--tr-c-llamada)', seguimiento: 'var(--tr-c-seguimiento)', resultados: 'var(--tr-c-resultados)', administrativo: 'var(--tr-c-administrativo)', compras: 'var(--tr-c-compras)' };
const fecha = (f: string) => new Date(`${f}T00:00:00Z`).toLocaleDateString('es-DO', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const h12 = (h: string) => { const [a = 0, b = 0] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; };

interface Props { d: BandejaTareas | undefined; tab: EstadoBandeja; setTab: (t: EstadoBandeja) => void; abrir: (t: Tarea) => void; motor: Motor | null; mover: (t: Tarea, fecha: string, hora: string | null) => void }

export function Bandeja({ d, tab, setTab, abrir, motor, mover }: Props) {
  const [ocupado, setOcupado] = useState(0);
  const marcar = async (t: Tarea) => {
    setOcupado(t.id);
    try { const x = await enviar('completar', { id: t.id, completada: !t.completada }); toast('ok', x.msg, { ms: 6000, accion: { txt: 'Deshacer', fn: () => void enviar('completar', { id: t.id, completada: t.completada }).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } }); }
    catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo marcar.'); } finally { setOcupado(0); }
  };
  // arrastrar una tarea de la bandeja al calendario
  const agarrar = (e: React.PointerEvent<HTMLElement>, t: Tarea) => {
    if (e.button !== 0 || !motor || !t.puede_mover || (e.target as HTMLElement).closest('.tr-band__ok')) return;
    const x0 = e.clientX, y0 = e.clientY, el = e.currentTarget, c = Math.max(0, Object.keys(CAT).indexOf(t.categoria));
    let clon: HTMLElement | null = null, globo: HTMLElement | null = null;
    const mv = (ev: PointerEvent) => {
      if (!clon) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        clon = document.createElement('div'); clon.className = 'tar-clon is-alzada'; clon.textContent = t.titulo;
        clon.style.setProperty('--f', `color-mix(in srgb, ${CAT[t.categoria] ?? CAT.general} 18%, var(--ck-card))`); clon.style.setProperty('--p', CAT[t.categoria] ?? CAT.general!); clon.style.setProperty('--t', 'var(--ck-text)');
        Object.assign(clon.style, { width: `${Math.min(240, el.offsetWidth)}px`, height: '40px' }); document.body.appendChild(clon);
        globo = document.createElement('div'); globo.className = 'ag-arr-globo'; document.body.appendChild(globo);
        document.documentElement.classList.add('ag-arr-agarra');
      }
      Object.assign(clon.style, { left: `${ev.clientX - 20}px`, top: `${ev.clientY - 14}px` });
      const txt = motor.externo.mueve(ev.clientX, ev.clientY, c, t.duracion || 30);
      globo!.hidden = !txt; if (txt) { globo!.textContent = txt; Object.assign(globo!.style, { left: `${ev.clientX}px`, top: `${ev.clientY - 22}px` }); }
    };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
      if (!clon) return;
      document.documentElement.classList.remove('ag-arr-agarra');
      const r = motor.externo.suelta();
      clon.classList.add(r ? 'is-suelta' : 'is-vuelve'); globo?.remove();
      const k = clon; window.setTimeout(() => k.remove(), 260);
      if (r) mover(t, r.fecha, r.hora);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  const c = d?.conteos;
  return (
    <aside className="tr-band" aria-label="Bandeja de tareas">
      <div className="tr-band__cab"><span className="tr-band__ico"><Icono n="inbox" /></span><div><h2>Bandeja</h2><p>Arrástralas al calendario para darles día y hora.</p></div></div>
      <div className="tr-band__tabs" role="group" aria-label="Filtro de la bandeja">
        {TABS.map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} className={k === 'vencidas' && c?.vencidas ? 'is-venc' : ''} onClick={() => setTab(k)}>{l} <b>{c?.[k] ?? 0}</b></button>)}
      </div>
      <div className="tr-band__lista" aria-live="polite">
        {!d ? <div className="eco-esqueleto"><i /><i /></div> : !d.tareas.length ? <Vacio icono="circle-check" titulo={VACIO[tab]!} /> : d.tareas.map((t, i) => (
          <div key={t.id} className={`tr-bi${t.completada ? ' is-hecha' : ''}${t.vencida ? ' is-venc' : ''}${t.puede_mover ? ' is-movible' : ''}`} style={{ ['--cat' as string]: CAT[t.categoria] ?? CAT.general, ['--i' as string]: Math.min(i, 12) }}
            onPointerDown={(e) => agarrar(e, t)}>
            <button type="button" className="tr-band__ok" aria-label={t.completada ? 'Reabrir' : 'Marcar hecha'} aria-pressed={t.completada} disabled={!t.puede_completar || ocupado === t.id} onClick={() => void marcar(t)}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4 6.8 11 12 5.4" /></svg></button>
            <button type="button" className="tr-bi__t" onClick={() => abrir(t)}>
              <b>{t.prioridad === 'alta' ? '! ' : ''}{t.titulo}</b>
              <small>{fecha(t.fecha)}{t.hora ? ` · ${h12(t.hora)}` : ' · sin hora'}{t.paciente ? ` · ${t.paciente}` : ''}{t.completada && t.completada_por_nombre ? ` · ${t.completada_por_nombre}` : ''}</small>
            </button>
          </div>
        ))}
      </div>
      <div className="tr-band__pie"><Icono n="repeat" /> Las que se repiten crean la siguiente al marcarlas hechas.</div>
    </aside>
  );
}
