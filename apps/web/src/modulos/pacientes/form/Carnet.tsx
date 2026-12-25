import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Icono } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { edad, esMenor, type Form } from './util';
import { cn } from '@/lib/utils';
import { FOCO } from '../clases';

/**
 * Columna derecha del formulario: el carnet del paciente que se llena mientras se escribe (color del sexo,
 * iniciales o foto, edad, documento, teléfono, sangre, seguro, tutor), el anillo de «Expediente completo» con lo que
 * falta y los pasos (el que está en pantalla se resalta; tocar uno lleva a él y pone el cursor en su primer campo).
 */
interface Props {
  f: Form;
  codigo: string | null;
  foto: string | null;
  pct: number;
  texto: string;
  hecho: Record<string, boolean>;
  /** [id, texto, número o ícono] */
  pasos: [string, string, number | string][];
  /** lim-5: la foto del paciente (solo al editar: el alta todavía no tiene ficha). */
  extra?: ReactNode;
}
const SEXO: Record<string, string> = { F: 'Femenino', M: 'Masculino', Otro: '' };
/** Etiqueta blanca sobre el carnet (Menor de edad, Sin documento). */
const ETIQUETA = 'inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-2xs font-extrabold text-black';

export function Carnet({ f, codigo, foto, pct, texto, hecho, pasos, extra }: Props) {
  const [activo, setActivo] = useState(pasos[0]?.[0] ?? '');
  const [rota, setRota] = useState(false);
  const e = edad(f.fechaNacimiento);
  const menor = esMenor(f);
  const nombre = `${f.nombre} ${f.apellido}`.trim();
  const ini = `${f.nombre.trim()[0] ?? ''}${f.apellido.trim()[0] ?? ''}`.toUpperCase() || '?';
  const doc = f.docTipo === 'ninguno' ? 'Sin documento' : f.docTipo === 'pasaporte' ? (f.pasaporte ? `Pas. ${f.pasaporte}` : '—') : f.cedula || '—';

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((ents) => ents.forEach((en) => en.isIntersecting && setActivo((en.target as HTMLElement).dataset.step ?? '')), { rootMargin: '-35% 0px -55% 0px' });
    document.querySelectorAll('section[data-step]').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [pasos.length]);
  const ir = (id: string) => {
    const t = document.getElementById(`pf-${id}`);
    if (!t) return;
    t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => t.querySelector<HTMLElement>('input:not([type=radio]):not([type=checkbox]), select, textarea')?.focus({ preventScroll: true }), 450);
  };

  const sexo = f.sexo === 'F' ? 'f' : f.sexo === 'M' ? 'm' : 'o';
  return (
    <aside aria-label="Vista previa del paciente" className="sticky top-24 grid gap-4 max-lg:static max-lg:-order-1 max-lg:grid-cols-2 max-md:grid-cols-1">
      <div data-sexo={sexo} className="pac-credencial relative overflow-hidden rounded-3xl px-4.5 pt-4.5 pb-4 text-white transition-all duration-500">
        <div aria-hidden="true" className="pac-reflejo pointer-events-none absolute -inset-x-3/5 -inset-y-2/5 animable:animate-pac-brillo" />
        <div className="relative z-1 flex items-center justify-between text-xs font-extrabold tracking-widest uppercase opacity-90">
          <span className="inline-flex items-center gap-1.5"><Icono n="heart-pulse" /> Expediente</span>
          <span className="rounded-lg bg-white/15 px-2 py-0.5 font-mono">{codigo ?? 'PAC-NUEVO'}</span>
        </div>
        <div className="relative z-1 my-4 flex items-center gap-3.5">
          <div className="grid size-18 flex-none place-items-center overflow-hidden rounded-3xl border-2 border-white/45 bg-white/20 text-2xl font-extrabold">
            {foto && !rota ? <img src={urlArchivo(foto) ?? undefined} alt="" className="size-full object-cover" onError={() => setRota(true)} /> : <span>{ini}</span>}
          </div>
          <div className="grid min-w-0 gap-1">
            <b className="text-lg leading-tight font-extrabold tracking-tight wrap-anywhere">{nombre || 'Nombre del paciente'}</b>
            <span className="min-h-4 text-xs opacity-90">{[e?.txt, SEXO[f.sexo], f.nacionalidad.trim()].filter(Boolean).join(' · ')}</span>
            <span className="flex flex-wrap gap-1">
              {menor && <span className={ETIQUETA}><Icono n="baby" /> Menor de edad</span>}
              {f.docTipo === 'ninguno' && <span className={ETIQUETA}><Icono n="file-x" /> Sin documento</span>}
            </span>
          </div>
        </div>
        <dl className="relative z-1 m-0 grid grid-cols-2 gap-x-3 gap-y-2 rounded-2xl bg-black/15 px-3.5 py-3 backdrop-blur-sm">
          {([['Documento', doc], ['Teléfono', f.telefono || '—'], ['Sangre', f.tipoSangre !== 'Desconocido' ? f.tipoSangre : '—'], ['Seguro', f.seguroMedico || '—']] as const).map(([t, v]) => (
            <div key={t} className="min-w-0"><dt className="text-2xs font-extrabold tracking-wider uppercase opacity-75">{t}</dt><dd className="m-0 mt-0.5 truncate font-mono text-sm font-bold">{v}</dd></div>
          ))}
        </dl>
        {menor && f.tutorNombre.trim() && (
          <div className="relative z-1 mt-3 flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-xs"><Icono n="shield-check" /><span>Tutor: <b>{f.tutorNombre}</b>{f.tutorParentesco ? ` (${f.tutorParentesco.toLowerCase()})` : ''}{f.tutorTelefono ? ` · ${f.tutorTelefono}` : ''}</span></div>
        )}
      </div>

      <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-card">
        <div className="pac-anillo pac-anillo-chico relative grid size-14 flex-none place-items-center rounded-full transition-all" style={{ ['--p' as string]: pct }}>
          <b className={cn('relative text-sm font-extrabold', pct === 100 && 'text-ok-texto')}>{pct}%</b>
        </div>
        <div className="grid min-w-0 gap-0.5"><b className="text-sm">Expediente completo</b><span className="text-xs text-muted-foreground">{texto}</span></div>
      </div>

      {extra}
      <nav aria-label="Pasos del formulario" className="grid gap-1 rounded-2xl border border-border bg-card p-2 shadow-card max-lg:hidden">
        {pasos.map(([id, t, n]) => (
          <a key={id} href={`#pf-${id}`} aria-current={activo === id ? 'step' : undefined} onClick={(ev) => { ev.preventDefault(); ir(id); }}
            className={cn('flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-bold text-muted-foreground no-underline transition-all hover:bg-muted hover:text-foreground', FOCO, activo === id && 'bg-primary/8 text-primary dark:text-primary-claro')}>
            <span className={cn('grid size-6.5 place-items-center rounded-lg border text-xs font-extrabold transition-all', hecho[id] ? 'border-transparent bg-ok text-white' : 'border-border bg-muted', id === 'menor' && !hecho[id] && 'text-aviso-texto')}>
              {typeof n === 'number' ? n : <Icono n={n} />}
            </span> {t}
          </a>
        ))}
      </nav>
    </aside>
  );
}
