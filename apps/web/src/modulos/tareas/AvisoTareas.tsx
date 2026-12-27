import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Tarea } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Tarjeta, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_AVISO, aviso, enviar } from './api';
import { CIRCULO_OK } from './clases';

/**
 * El aviso de tareas de la Agenda (tareas-aviso.js): si tienes tareas de hoy o vencidas a tu cargo, una tarjeta abajo a
 * la derecha con las tres primeras; el círculo la marca hecha ahí mismo, «Más tarde» la encoge a una pastilla que late
 * (se recuerda el resto del día en esta pestaña) y «Abrir Tareas» va al módulo. Se refresca cada 2 minutos.
 */
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const CLAVE = () => `tar.aviso.${hoyRd()}`;
const leer = () => { try { return sessionStorage.getItem(CLAVE()) === '1'; } catch { return false; } };
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
/** Esquina de abajo a la derecha (sobre la zona segura en el celular). */
const ESQUINA = 'esquina-tareas fixed z-900';
const cuando = (t: Tarea) => (t.vencida ? `${DIAS[new Date(`${t.fecha}T00:00:00`).getDay()]} ${Number(t.fecha.slice(8))}` : t.hora ?? 'Hoy');

/** En la Agenda va por encima de su barra de abajo y se aparta mientras se arrastra una cita. */
const EN_AGENDA = 'bottom-19.5! [.ag-arr-agarra_&]:pointer-events-none [.ag-arr-agarra_&]:opacity-0';

export function AvisoTareas({ enAgenda }: { enAgenda?: boolean }) {
  const navegar = useNavigate();
  const [chica, setChica] = useState(() => leer() || (typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches));
  const [hechas, setHechas] = useState<number[]>([]);
  const { datos } = useConsulta(CLAVE_AVISO, aviso, { cadaMs: 120_000 });
  if (!datos?.total) return null;
  const lista = datos.tareas.filter((t) => !hechas.includes(t.id)).slice(0, 3);
  const encoger = (v: boolean) => { setChica(v); try { if (v) sessionStorage.setItem(CLAVE(), '1'); else sessionStorage.removeItem(CLAVE()); } catch { /* sin almacenamiento */ } };
  const marcar = async (t: Tarea) => {
    setHechas((h) => [...h, t.id]);
    try { const x = await enviar('completar', { id: t.id, completada: true }); toast('ok', x.msg); }
    catch (e) { setHechas((h) => h.filter((i) => i !== t.id)); toast('error', e instanceof Error ? e.message : 'No se pudo marcar la tarea como hecha. Vuelve a intentarlo.'); }
  };
  const resumen = [datos.hoy && `${datos.hoy} para hoy`, datos.vencidas && `${datos.vencidas} vencida${datos.vencidas === 1 ? '' : 's'}`].filter(Boolean).join(' · ');

  if (chica) return (
    <button type="button" className={cn(ESQUINA, enAgenda && EN_AGENDA, 'inline-flex h-10 items-center gap-2 rounded-full border-0 px-3.5 text-white shadow-lg transition-transform active:scale-94 animable:animate-tarea-late focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-foreground pointer-coarse:h-12',
      datos.vencidas ? 'bg-tarea-peligro' : 'bg-primary')} onClick={() => encoger(false)} aria-label={`Tareas pendientes: ${resumen}. Mostrar.`}>
      <Icono n="list-checks" /><b>{datos.total}</b>
    </button>
  );
  const sub = 'text-xs text-muted-foreground';
  return (
    <Tarjeta libre como="aside" clase={cn(ESQUINA, enAgenda && EN_AGENDA, 'w-85 max-w-ventana px-4 pt-3.5 pb-3 shadow-lg animable:animate-tarea-aviso')} aria-label="Tareas pendientes">
      <header className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-md bg-primary/14 text-primary dark:text-primary-claro"><Icono n="list-checks" /></span>
        <div className="flex min-w-0 flex-1 flex-col"><b>Tus tareas</b><small className={datos.vencidas ? 'text-xs text-tarea-peligro' : sub}>{resumen}</small></div>
        <BotonIcono icono="minus" etiqueta="Más tarde" onClick={() => encoger(true)} />
      </header>
      <ul className="mt-2.5 mb-1.5 list-none p-0">
        {lista.map((t) => (
          <li key={t.id} className="flex items-center gap-2.5 py-1.5">
            <button type="button" className={CIRCULO_OK} aria-label={`Marcar hecha: ${t.titulo}`} disabled={!t.puede_completar} onClick={() => void marcar(t)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4 6.8 11 12 5.4" /></svg></button>
            <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-sm font-semibold">{t.prioridad === 'alta' ? '! ' : ''}{t.titulo}</b><small className={t.vencida ? 'text-xs text-tarea-peligro' : sub}>{cuando(t)}{t.paciente ? ` · ${t.paciente}` : ''}</small></span>
          </li>
        ))}
        {!lista.length && <li className="flex items-center justify-center gap-2 py-1.5 text-sm text-muted-foreground"><Icono n="party-popper" /> ¡Listo por ahora!</li>}
      </ul>
      <footer className="flex justify-end gap-2">
        <Boton variante="ghost" tamano="sm" onClick={() => encoger(true)}>Más tarde</Boton>
        <Boton variante="soft" tamano="sm" icono="arrow-right" onClick={() => navegar('/tareas')}>Abrir Tareas</Boton>
      </footer>
    </Tarjeta>
  );
}
