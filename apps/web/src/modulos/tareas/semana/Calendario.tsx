import { useEffect, useMemo, useRef, useState } from 'react';
import type { Tarea } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono } from '@/kit';
import { estadoVista, guardarVista } from '@/lib/consulta';
import { DIAL, MES3, MESES, aDias, ahoraRd, deDias, diaSemana, isoDe, semanaIso } from './base';
import type { Semana } from './motor';
import type { Manos } from './tipos';
import { VistaSemana } from './VistaSemana';
import { VistaAnio, VistaMes } from './VistaMes';

/**
 * El calendario de Tareas con la piel de tareas.php del CRM (la barra ‹ Hoy › con el mes y la semana, la rejilla, las
 * tarjetas con su círculo de hecha y la bandeja al lado) sobre el motor de resortes, y, como pidió Carlos, las vistas Día, Mes y Año además de la Semana (por defecto). Reemplaza
 * al calendario «Época». Teclas: Re Pág / Av Pág período · T hoy (la página atiende N = nueva).
 */
export type VistaCal = 'day' | 'week' | 'month' | 'year';
/** Lo que la bandeja y el mini contenedor usan del calendario (arrastrar desde fuera) y la tecla T. */
export interface Motor {
  hoy: () => void;
  externo: { mueve: (cx: number, cy: number, c: number, dur: number) => string | null; suelta: () => { fecha: string; hora: string | null } | null };
}
const VISTAS: [VistaCal, string, string][] = [['day', 'Día', 'calendar-clock'], ['week', 'Semana', 'calendar-range'], ['month', 'Mes', 'calendar'], ['year', 'Año', 'calendar-days']];

interface Props extends Manos { tareas: Tarea[]; cats: boolean[]; alAnio: (anio: number) => void; alMotor: (m: Motor | null) => void }

export function Calendario({ tareas, cats, alAnio, alMotor, ...manos }: Props) {
  const hoy = ahoraRd().dia;
  const [vista, setVista] = useState<VistaCal>(() => estadoVista('tareas:cal', 'week' as VistaCal));
  const [foco, setFoco] = useState(hoy);
  const sem = useRef<Semana | null>(null);
  const cambiarVista = (v: VistaCal) => { setVista(v); guardarVista('tareas:cal', v); };
  const inicio = vista === 'week' ? foco - diaSemana(foco) : foco;
  const f = deDias(vista === 'week' ? inicio + 3 : foco);

  // el año de las tareas sigue al foco (la página pide las del año que se ve)
  useEffect(() => { alAnio(f.y); }, [f.y]); // eslint-disable-line react-hooks/exhaustive-deps

  /** ‹ › : Día y Semana deslizan con el motor; Mes y Año cambian el foco. */
  const paso = (k: number) => {
    if ((vista === 'day' || vista === 'week') && sem.current) { sem.current.ir(k); return; }
    if (vista === 'month') { const m = f.m - 1 + k; setFoco(aDias(f.y + Math.floor(m / 12), ((m % 12) + 12) % 12 + 1, 1)); }
    else if (vista === 'year') setFoco(aDias(f.y + k, 1, 1));
  };
  const irHoy = () => { if ((vista === 'day' || vista === 'week') && sem.current) sem.current.hoy(); setFoco(hoy); };

  // la fachada para la bandeja: en Día y Semana el motor; en Mes y Año, el día bajo el puntero
  const fachada = useMemo<Motor>(() => ({
    hoy: irHoy,
    externo: {
      mueve: (cx, cy, c, d) => {
        if (sem.current) return sem.current.externo.mueve(cx, cy, c, d);
        const fe = (document.elementFromPoint(cx, cy) as HTMLElement | null)?.closest('[data-fecha]') as HTMLElement | null;
        destinoExt.current = fe?.dataset.fecha ?? null;
        return destinoExt.current ? `${deDias(aDias(+destinoExt.current.slice(0, 4), +destinoExt.current.slice(5, 7), +destinoExt.current.slice(8, 10))).d} · sin hora` : null;
      },
      suelta: () => { if (sem.current) return sem.current.externo.suelta(); const r = destinoExt.current; destinoExt.current = null; return r ? { fecha: r, hora: null } : null; },
    },
  }), [vista]); // eslint-disable-line react-hooks/exhaustive-deps
  const destinoExt = useRef<string | null>(null);
  useEffect(() => { alMotor(fachada); return () => alMotor(null); }, [fachada]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // Re Pág / Av Pág período · T hoy (fuera de los campos)
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(t.tagName) || t.isContentEditable || document.querySelector('.ck-modal-ov.is-open, .ck-modal-ov')) return;
      if (e.key === 'PageUp') { e.preventDefault(); paso(-1); } else if (e.key === 'PageDown') { e.preventDefault(); paso(1); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });

  const rango = vista === 'week'
    ? (() => { const a = deDias(inicio), b = deDias(inicio + 6); return `Semana ${semanaIso(inicio)} · ${a.d}${a.m !== b.m ? ` ${MES3[a.m - 1]}` : ''} – ${b.d} ${MES3[b.m - 1]}`; })()
    : vista === 'day' ? `${DIAL[diaSemana(foco)]![0]!.toUpperCase()}${DIAL[diaSemana(foco)]!.slice(1)} ${f.d}${foco === hoy ? ' · hoy' : ''}`
      : vista === 'month' ? `${tareas.filter((t) => t.fecha.slice(0, 7) === isoDe(foco).slice(0, 7)).length} tareas en el mes` : `${tareas.length} tareas en el año`;
  const enHoy = vista === 'year' ? f.y === deDias(hoy).y : vista === 'month' ? isoDe(foco).slice(0, 7) === isoDe(hoy).slice(0, 7) : vista === 'week' ? inicio === hoy - diaSemana(hoy) : foco === hoy;
  const irDia = (n: number) => { setFoco(n); cambiarVista('day'); };

  return (
    <section className="sm-raiz sm-wrap" aria-label="Calendario de tareas">
      {/* Un grupo con 8 px dentro y 24 antes del calendario (reglas-espaciado E1/E2/E5, guardian-espaciado 13-dic-2026) */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="sm-nav inline-flex items-center gap-2" role="group" aria-label="Período">
          <BotonIcono icono="chevron-left" etiqueta="Anterior (Re Pág)" title="Anterior (Re Pág)" onClick={() => paso(-1)} />
          <Boton variante="ghost" tamano="sm" onClick={irHoy} aria-current={enHoy ? 'true' : 'false'} title="Ir a hoy (T)">Hoy</Boton>
          <BotonIcono icono="chevron-right" etiqueta="Siguiente (Av Pág)" title="Siguiente (Av Pág)" onClick={() => paso(1)} />
        </div>
        <div className="sm-rango-t" aria-live="polite"><b key={`${vista}-${f.y}-${f.m}`}>{vista === 'year' ? f.y : `${MESES[f.m - 1]} ${f.y}`}</b><small key={rango}>{rango}</small></div>
        {/* Vistas del mismo contenido: Alternar, no pestañas, así no salen como rejilla de secciones (app-7 P2, Carlos 13-dic-2026) */}
        <Alternar className="ml-auto max-w-full max-sm:ml-0" etiqueta="Vista del calendario" valor={vista} onCambiar={(v) => cambiarVista(v as VistaCal)}
          opciones={VISTAS.map(([v, l, ico]) => ({ valor: v, etiqueta: l, icono: ico }))} />
      </div>
      {(vista === 'day' || vista === 'week') && (
        <VistaSemana key={vista} ndias={vista === 'day' ? 1 : 7} inicio={inicio} tareas={tareas} cats={cats} manos={manos}
          alPeriodo={(i) => setFoco(vista === 'week' ? i + (foco - inicio) : i)} alMotor={(m) => { sem.current = m; }} />
      )}
      {vista === 'month' && <VistaMes foco={foco} hoy={hoy} tareas={tareas} cats={cats} manos={manos} irDia={irDia} />}
      {vista === 'year' && <VistaAnio anio={f.y} hoy={hoy} tareas={tareas} cats={cats} irDia={irDia} irMes={(n) => { setFoco(n); cambiarVista('month'); }} />}
    </section>
  );
}
