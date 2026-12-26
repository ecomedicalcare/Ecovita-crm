import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Dialog as D } from 'radix-ui';
import { FIN_RECORRIDO, type MisRecorridos, type Paso, type PasoDicho, type TemaEco } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { toast, useMedia } from '@/kit';
import { cn } from '@/lib/utils';
import type { ModoEsfera } from './esfera';
import { PanelRecorrido } from './PanelRecorrido';
import { recorridoDe, type Recorrido as Datos } from './recorridos';
import { anotar, opinar, useMisRecorridos } from './recorridos/mios';
import { usePasos } from './recorridos/usePasos';
import { TarjetaRecorrido } from './TarjetaRecorrido';
import { useGuion } from './useGuion';
import { useSenal } from './useSenal';
import { useMio } from './traje';
import { prepararVoz } from './voz';

interface P { clave: string; voz: boolean; setVoz: (v: boolean) => void; onSalir: () => void; onOtro: () => void; onElegir: (clave: string) => void; onPreguntar: (t: TemaEco) => void; alCerrar: (e: Event) => void }
/** Lo que pintan el panel (pantallas grandes) y la tarjeta (celular y tablet). */
export interface VistaRecorrido {
  r: Datos; pasos: readonly Paso[] | null; n: number; total: number; fin: boolean; /** Al final, la primera parte sin ver (0 = las vio todas). */ falta: number; dice: { titulo: string; texto: string }; modo: ModoEsfera;
  voz: boolean; alternarVoz: (() => void) | null; irA: (n: number) => void; salir: () => void; opinion: boolean | null; opinar: ((si: boolean) => void) | null; titulo: RefObject<HTMLHeadingElement | null>;
}

/** Quien la calla no la vuelve a oír sola, aunque la clínica la encienda en cada recorrido. Hasta recargar. */
let callada = false;

/**
 * eco-3 (Carlos, 25-dic-2026) · Eco enseña un módulo en su propia pantalla: lo abre, atenúa todo e ilumina cada parte con
 * su explicación. En pantallas grandes el desglose completo va en un panel a la derecha; en el celular, en una tarjeta.
 * Solo enseña: mientras dura, lo de atrás no se puede tocar, así que no cambia nada.
 */
export function Recorrido(p: P) {
  // Espera sus textos y ajustes; sin conexión sigue con los de fábrica
  const { datos, error } = useMisRecorridos();
  return datos || error ? <Guia {...p} mios={datos ?? null} /> : null;
}

function Guia({ mios, ...p }: P & { mios: MisRecorridos | null }) {
  // Lo que llegue a medio recorrido no cambia lo que se está diciendo
  const [textos] = useState(mios?.textos), r = useMemo(() => recorridoDe(p.clave, textos), [p.clave, textos]), [lista, setLista] = useState(false), [quieto, setQuieto] = useState(false);
  // «Leer los recorridos en voz alta»: la enciende al empezar y, si fue ella, la apaga al salir
  const ponVoz = useRef(p.setVoz), conVoz = useRef(!!mios?.narrar && !p.voz && !callada);
  ponVoz.current = p.setVoz;
  useEffect(() => {
    if (!conVoz.current) return;
    prepararVoz(); ponVoz.current(true);
    return () => ponVoz.current(false);
  }, []);
  // Al pasar de un módulo a otro el panel se queda quieto: solo entra deslizándose la primera vez
  return r ? <Andar key={r.clave} r={r} lista={lista} setLista={setLista} quieto={quieto} yaHecho={!!mios?.hechos.includes(r.clave)} {...p} onElegir={(k) => { setQuieto(true); p.onElegir(k); }} /> : null;
}

function Andar({ r, voz, setVoz, onSalir, onOtro, onElegir, onPreguntar, alCerrar, lista, setLista, quieto, yaHecho }: P & { r: Datos; yaHecho: boolean; lista: boolean; quieto: boolean; setLista: (x: boolean) => void }) {
  const grande = useMedia('(width >= 64rem) and (height > 31.25rem)'), enLista = grande && lista;
  const hallado = usePasos(r, onSalir), pasos = hallado?.pasos ?? null, aMedias = !!hallado?.aMedias, [n, setN] = useState(0), [modo, setModo] = useState<ModoEsfera>('piensa');
  const foco = useRef<HTMLDivElement>(null), tarjeta = useRef<HTMLDivElement>(null), titulo = useRef<HTMLHeadingElement>(null);
  const muda = useMio().callada;
  const guion = useGuion(setModo, voz, setVoz), { decir, reposar: callar } = guion;
  // 0 = presentación, 1…N = los pasos, N + 1 = el final
  const total = pasos?.length ?? 0, paso = n > 0 && n <= total ? pasos![n - 1]! : null, fin = !!pasos && n > total;
  // Terminado es haber visto cada parte: saltar a la última no cuenta. Quien ya lo terminó una vez puede ver solo lo que quiera
  const [vistos, setVistos] = useState<ReadonlySet<number>>(new Set()), sinVer = Array.from({ length: total }, (_, i) => i + 1).filter((x) => !vistos.has(x));
  const falta = fin && !aMedias && !yaHecho ? (sinVer[0] ?? 0) : 0, completo = fin && !aMedias && !falta;
  useEffect(() => { if (n > 0 && n <= total && !vistos.has(n)) setVistos((v) => new Set(v).add(n)); }, [n, total, vistos]);
  const dice = useMemo(() => {
    if (!pasos) return { titulo: r.titulo, texto: 'Abriendo la pantalla…' };
    if (paso) return { titulo: paso[1], texto: paso[2] };
    if (fin && aMedias) return { titulo: 'Vimos una parte', texto: 'La pantalla no terminó de cargar. Repite el recorrido en un momento para verla completa.' };
    if (falta) return { titulo: sinVer.length === 1 ? 'Te falta una parte' : `Te faltan ${sinVer.length} partes`, texto: 'Míralas para que el recorrido quede terminado.' };
    if (fin) return { titulo: 'Eso es todo', texto: `Ya conoces ${r.clave === 'general' ? 'Ecognia' : r.titulo}. Puedes repetirlo cuando quieras.` };
    return total ? { titulo: r.titulo, texto: r.intro } : { titulo: r.titulo, texto: 'No pude ver esta pantalla ahora. Prueba otra vez en un momento.' };
  }, [pasos, paso, fin, aMedias, total, r, falta, sinVer.length]);
  // Lo mismo que está grabado con cada voz (tools/grabar-voz.mjs) y que ElevenLabs puede leer
  const lugar: PasoDicho | null = aMedias || !total || falta ? null : fin ? 'fin' : paso ? r.pasos.indexOf(paso) : 'intro';
  const dicho = lugar === null ? `${dice.titulo}. ${dice.texto}` : { texto: lugar === 'intro' ? r.intro : lugar === 'fin' ? FIN_RECORRIDO : `${dice.titulo}. ${dice.texto}`, recorrido: { clave: r.clave, paso: lugar } };
  useSenal(paso && !enLista ? paso[0] : null, r.clave === 'general', foco, tarjeta);
  useEffect(() => {
    if (enLista) callar();
    if (enLista || !pasos) return;
    decir(dicho, voz, false);
    // En el panel el foco se queda en lo que se tocó; la tarjeta cambia de sitio, así que va a su título
    if (!grande || !n) titulo.current?.focus({ preventScroll: true });
  }, [n, pasos, enLista]); // eslint-disable-line react-hooks/exhaustive-deps
  // Queda en su cuenta cuántas partes vio y si lo terminó; pasar rápido de paso en paso cuenta una vez
  const [opinion, setOpinion] = useState<boolean | null>(null), anotado = useRef<Promise<void> | null>(null), uid = useAuth().usuario?.id ?? 0;
  useEffect(() => {
    if (!vistos.size || anotado.current) return;
    if (completo) { anotado.current = anotar(uid, r.clave, total, total, true); return; }
    const id = setTimeout(() => void anotar(uid, r.clave, vistos.size, total, false), 800);
    return () => clearTimeout(id);
  }, [vistos, total, completo, r.clave, uid]);
  const decirOpinion = (sirvio: boolean) => { setOpinion(sirvio); void Promise.resolve(anotado.current).then(() => opinar({ clave: r.clave, sirvio })).catch((e: Error) => { setOpinion(null); toast('error', e.message); }); };
  // Al abrir o cerrar la lista, o al girar la tablet, lo que tenía el foco desaparece: va al título de lo que queda
  const antes = useRef({ enLista, grande });
  useEffect(() => {
    if (!grande) setLista(false);
    if (antes.current.enLista === enLista && antes.current.grande === grande) return;
    antes.current = { enLista, grande };
    (enLista ? document.querySelector<HTMLElement>('[data-eco-panel] [data-eco-foco]') : titulo.current)?.focus({ preventScroll: true });
  }, [enLista, grande, setLista]);
  // Dentro del toque: Safari solo deja sonar lo que empezó con uno
  const irA = (x: number) => { if (voz) prepararVoz(); setN(Math.max(0, Math.min(total + 1, x))); };
  const v: VistaRecorrido = { r, pasos, n, total, fin, falta, dice, modo, voz, irA, salir: onSalir, titulo, opinion, opinar: completo ? decirOpinion : null,
    alternarVoz: muda ? null : () => { callada = !guion.alternarVoz(); if (!callada) decir(enLista ? 'Elige un módulo para ver sus partes.' : dicho, true, false); } };
  return (
    <D.Root open onOpenChange={(o) => !o && onSalir()}>
      <D.Portal>
        {/* Deja quieto lo de atrás: sin esto la rueda o el dedo se llevan lo que Eco señala */}
        <D.Overlay className="fixed inset-0" />
        <D.Content data-eco-recorrido={r.clave} aria-describedby="eco-paso" onOpenAutoFocus={(e) => { e.preventDefault(); titulo.current?.focus({ preventScroll: true }); }} onCloseAutoFocus={alCerrar}
          onEscapeKeyDown={(e) => { if (enLista) { e.preventDefault(); setLista(false); } }}
          onKeyDown={(e) => { if (!total || enLista) return; if (e.key === 'ArrowRight' && !fin) irA(n + 1); if (e.key === 'ArrowLeft') irA(n - 1); }}
          className={cn('eco-capa fixed inset-0 overflow-hidden outline-none', !quieto && 'animable:animate-in animable:fade-in')}>
          <div ref={foco} key={n} aria-hidden="true" className={cn('pointer-events-none fixed', paso && !enLista ? 'eco-foco animable:animate-in animable:fade-in' : 'eco-foco-nada')} />
          {grande ? <PanelRecorrido v={v} lista={lista} quieto={quieto} onLista={setLista} onElegir={onElegir} onPreguntar={onPreguntar} /> : <TarjetaRecorrido v={v} caja={tarjeta} onOtro={onOtro} />}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
