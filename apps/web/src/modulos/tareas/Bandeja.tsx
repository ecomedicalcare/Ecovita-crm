import { useState } from 'react';
import type { BandejaTareas, EstadoBandeja, Tarea } from '@ecovita/shared';
import { Cargando, FalloLinea, Icono, PestanasGoo, Tarjeta, Vacio, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { enviar } from './api';
import type { Motor } from './semana/Calendario';
import { CIRCULO_OK } from './clases';

/**
 * La bandeja del CRM (aside #trBand de tareas.php): Vencidas, Hoy, Sin hora y Hechas con su número; cada tarea se marca
 * hecha con el círculo, se abre con un toque y se arrastra al calendario para darle día y hora (el calendario marca dónde
 * cae). Las que se repiten crean la siguiente al marcarlas hechas.
 */
export const TABS: [EstadoBandeja, string][] = [['vencidas', 'Vencidas'], ['hoy', 'Hoy'], ['sinhora', 'Sin hora'], ['completadas', 'Hechas']];
const VACIO: Record<string, string> = { vencidas: 'No hay tareas vencidas.', hoy: 'Nada pendiente para hoy.', sinhora: 'No hay tareas sin hora.', completadas: 'Todavía no hay tareas hechas.' };
/** Fila de la bandeja: borde izquierdo y fondo suave del color de su categoría; entra escalonada. */
const FILA = 'color-cat my-2 flex touch-pan-y items-center gap-2 rounded-md border-l-3 border-cat bg-cat/6 px-2 py-2 animable:animate-tarea-entra transition hover:-translate-y-px hover:shadow-md';
const CAT: Record<string, string> = { general: 'var(--tr-c-general)', llamada: 'var(--tr-c-llamada)', seguimiento: 'var(--tr-c-seguimiento)', resultados: 'var(--tr-c-resultados)', administrativo: 'var(--tr-c-administrativo)', compras: 'var(--tr-c-compras)' };
const fecha = (f: string) => new Date(`${f}T00:00:00Z`).toLocaleDateString('es-DO', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const h12 = (h: string) => { const [a = 0, b = 0] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; };

interface Props { d: BandejaTareas | undefined; tab: EstadoBandeja; setTab: (t: EstadoBandeja) => void; abrir: (t: Tarea) => void; motor: Motor | null; mover: (t: Tarea, fecha: string, hora: string | null) => void;
  /** Error al cargar la bandeja y su reintento (M4: nunca queda en el esqueleto). */
  error?: string | null; reintentar?: () => unknown }

export function Bandeja({ d, tab, setTab, abrir, motor, mover, error, reintentar }: Props) {
  const [ocupado, setOcupado] = useState(0);
  const marcar = async (t: Tarea) => {
    setOcupado(t.id);
    try { const x = await enviar('completar', { id: t.id, completada: !t.completada }); toast('ok', x.msg, { ms: 6000, accion: { txt: 'Deshacer', fn: () => void enviar('completar', { id: t.id, completada: t.completada }).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } }); }
    catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo marcar la tarea. Vuelve a intentarlo.'); } finally { setOcupado(0); }
  };
  // arrastrar una tarea de la bandeja al calendario
  const agarrar = (e: React.PointerEvent<HTMLElement>, t: Tarea) => {
    if (e.button !== 0 || !motor || !t.puede_mover || (e.target as HTMLElement).closest('[data-hecha]')) return;
    const x0 = e.clientX, y0 = e.clientY, el = e.currentTarget, c = Math.max(0, Object.keys(CAT).indexOf(t.categoria));
    let clon: HTMLElement | null = null, globo: HTMLElement | null = null;
    const mv = (ev: PointerEvent) => {
      if (!clon) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        clon = document.createElement('div'); clon.className = 'tarea-clon is-alzada'; clon.textContent = t.titulo;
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
    <Tarjeta libre como="aside" clase="bandeja-tareas flex flex-col overflow-hidden" aria-label="Bandeja de tareas">
      <div className="flex gap-3 px-4 pt-4 pb-2">
        <span className="grid size-8 flex-none place-items-center rounded-md bg-primary/12 text-primary dark:text-primary-claro"><Icono n="inbox" /></span>
        <div><h2 className="m-0 text-base font-bold">Bandeja</h2><p className="mt-0.5 text-xs text-muted-foreground">Arrástralas al calendario para darles día y hora.</p></div>
      </div>
      <div className="border-b border-border px-4 pb-4">
        <PestanasGoo etiqueta="Filtro de la bandeja" controla="tareas-bandeja" activa={tab} onCambiar={(v) => setTab(v as EstadoBandeja)}
          pestanas={TABS.map(([k, l]) => ({ valor: k, etiqueta: l, contador: c?.[k] ?? 0, ...(k === 'vencidas' && c?.vencidas ? { aviso: 'danger' as const } : {}) }))} />
      </div>
      <div id="tareas-bandeja" className="max-h-bandeja scroll-oculto overflow-auto px-2 py-1 mascara-vertical" aria-live="polite">
        {!d && error ? <FalloLinea mensaje={error} onReintentar={reintentar} /> : !d ? <Cargando n={2} clase="p-2" /> : !d.tareas.length ? <Vacio icono="circle-check" titulo={VACIO[tab]!} /> : d.tareas.map((t, i) => (
          <div key={t.id} data-cat={t.categoria} className={FILA} style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }} onPointerDown={(e) => agarrar(e, t)}>
            <button type="button" data-hecha className={CIRCULO_OK} aria-label={t.completada ? `Reabrir tarea: ${t.titulo}` : `Marcar hecha: ${t.titulo}`} aria-pressed={t.completada} disabled={!t.puede_completar || ocupado === t.id} onClick={() => void marcar(t)}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4 6.8 11 12 5.4" /></svg></button>
            <button type="button" className={cn('flex min-w-0 flex-1 flex-col border-0 bg-transparent p-0 text-left', t.puede_mover ? 'cursor-grab' : 'cursor-pointer')} onClick={() => abrir(t)}>
              <b className={cn('truncate text-sm', t.completada && 'text-muted-foreground line-through')}>{t.prioridad === 'alta' ? '! ' : ''}{t.titulo}</b>
              <small className={cn('truncate text-xs', t.vencida ? 'text-tarea-peligro' : 'text-muted-foreground')}>{fecha(t.fecha)}{t.hora ? ` · ${h12(t.hora)}` : ' · sin hora'}{t.paciente ? ` · ${t.paciente}` : ''}{t.completada && t.completada_por_nombre ? ` · ${t.completada_por_nombre}` : ''}</small>
            </button>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 border-t border-border p-4 text-xs text-muted-foreground"><Icono n="repeat" /> Las que se repiten crean la siguiente al marcarlas hechas.</div>
    </Tarjeta>
  );
}
