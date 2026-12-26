import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { proximoDicho, type DichoGlobo } from '@ecovita/shared';
import { hayCapaAbierta } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { moduloDeRuta } from '../catalogo';
import * as api from './api';
import { hechos } from './recorridos';

/** Cuándo habla el globito (eco-10). Los tiempos son los del CRM anterior: el primero a los 3 s y la X lo calla 15 minutos. */
const PRIMERO_MS = 3000, REINTENTO_MS = 2500, ESCRIBIENDO_MS = 6000, CALLADO_MS = 15 * 60_000, REFRESCO_MS = 5 * 60_000;
/** En el equipo, para que calle en todas sus pestañas; se borra al cerrar la sesión (AuthContext). */
const LLAVE = 'eco-globo-callado';
/** Lo que se lee de un vistazo, más un poco por cada letra. */
const dura = (d: DichoGlobo) => Math.max(5000, 2500 + d.texto.length * 60);
const calladoHasta = () => { try { return Number(localStorage.getItem(LLAVE)) || 0; } catch { return 0; } };
/** Con esto en pantalla, el globito espera. */
const ESTORBAN = '.eco-noche, .eco-capa, .eco-panel, .eco-aviso, .esquina-tareas, [aria-labelledby=aviso-cookies-titulo], dialog[open], #crmHeader [aria-expanded=true]';
const visible = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].find((x) => x.offsetWidth > 0);
export type AnclaGlobo = 'abajo' | 'cabecera';
export const botonDe = (a: AnclaGlobo) => visible(a === 'abajo' ? '.eco-flotante' : '.eco-boton:not(.eco-flotante)');

/** En qué vuelta se dijo cada mensaje, para seguir donde iba al cambiar de pantalla. Solo en memoria. */
const ultima = new Map<string, number>();
let vuelta = 0;
/** El mouse o el foco encima: no se va mientras lo leen. En táctil el «encima» se queda pegado, así que no cuenta. */
const leyendo = () => !!document.querySelector(matchMedia('(hover: hover)').matches ? '.eco-globo:hover, .eco-globo:focus-within' : '.eco-globo:focus-within');

export function useGlobo() {
  const { datos } = useConsulta(api.CLAVE_GLOBO, api.globo, { frescoMs: REFRESCO_MS, cadaMs: REFRESCO_MS });
  const modulo = moduloDeRuta(useLocation().pathname)?.k ?? null;
  const [dicho, setDicho] = useState<{ d: DichoGlobo; ancla: AnclaGlobo } | null>(null);
  const escribio = useRef(0), despertar = useRef<() => void>(() => undefined), vez = useRef(0);
  const modo = datos?.modo ?? 'apagado', pausa = (datos?.cada ?? 12) * 1000;
  // Un recorrido que ya terminó no se vuelve a ofrecer; lo que escribió la clínica sale siempre
  // Por su contenido: si el refresco trae lo mismo, no se corta el mensaje que está en pantalla
  const dichos = JSON.stringify(datos?.dichos ?? []);
  const cola = useMemo(() => { const ya = hechos(); return (JSON.parse(dichos) as DichoGlobo[]).filter((d) => d.de !== 'guia' || d.accion.tipo !== 'recorrido' || !ya.has(d.accion.clave)); }, [dichos]);

  useEffect(() => {
    if (modo === 'apagado' || !cola.length) return setDicho(null);
    let t: ReturnType<typeof setTimeout>;
    const luego = (f: () => void, ms: number) => { clearTimeout(t); t = setTimeout(f, ms); };
    const sacar = () => {
      const falta = calladoHasta() - Date.now();
      if (falta > 0) { setDicho(null); return luego(sacar, falta); }
      const donde = (['abajo', 'cabecera'] as const).filter(botonDe);
      if (document.hidden || !donde.length || hayCapaAbierta() || visible(ESTORBAN) || Date.now() - escribio.current < ESCRIBIENDO_MS) { setDicho(null); return luego(sacar, REINTENTO_MS); }
      const d = proximoDicho(cola, modulo, vuelta, ultima)!;
      ultima.set(d.id, vuelta++);
      // Con la esfera en los dos lados, habla una vez desde cada una
      setDicho({ d, ancla: donde[vez.current++ % donde.length]! });
      luego(guardarse, modo === 'siempre' ? Math.max(pausa, dura(d)) : dura(d));
    };
    const guardarse = () => {
      if (leyendo()) return luego(guardarse, 1000);
      if (modo === 'siempre') return sacar();
      setDicho(null); luego(sacar, pausa);
    };
    despertar.current = () => { setDicho(null); luego(sacar, Math.max(REINTENTO_MS, calladoHasta() - Date.now())); };
    const alEscribir = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('.eco-globo')) return;
      escribio.current = Date.now();
      setDicho(null); luego(sacar, ESCRIBIENDO_MS);
    };
    luego(sacar, PRIMERO_MS);
    document.addEventListener('input', alEscribir, true);
    return () => { clearTimeout(t); setDicho(null); document.removeEventListener('input', alEscribir, true); };
  }, [cola, modulo, modo, pausa]);

  const soltar = useCallback(() => despertar.current(), []);
  const callar = useCallback(() => {
    try { localStorage.setItem(LLAVE, String(Date.now() + CALLADO_MS)); } catch { /* sin almacenamiento: vuelve con el próximo turno */ }
    despertar.current();
  }, []);
  return { dicho, soltar, callar };
}
