import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Icono } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { edad, esMenor, type Form } from './util';
import '@/kit/estilos/modulos/pacientes-form.css';

/**
 * Columna derecha del formulario (pf-side): el carnet del paciente que se llena mientras se escribe (color del sexo,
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
    document.querySelectorAll('.pf-step[data-step]').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [pasos.length]);
  const ir = (id: string) => {
    const t = document.getElementById(`pf-${id}`);
    if (!t) return;
    t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => t.querySelector<HTMLElement>('input:not([type=radio]):not([type=checkbox]), select, textarea')?.focus({ preventScroll: true }), 450);
  };

  return (
    <aside className="pf-side" aria-label="Vista previa del paciente">
      <div className={`pf-card pf-card--${f.sexo === 'F' ? 'f' : f.sexo === 'M' ? 'm' : 'o'}`}>
        <div className="pf-card__shine" aria-hidden="true" />
        <div className="pf-card__top"><span className="pf-card__brand"><Icono n="heart-pulse" /> Expediente</span><span className="pf-card__code">{codigo ?? 'PAC-NUEVO'}</span></div>
        <div className="pf-card__body">
          <div className="pf-card__ava">{foto && !rota ? <img src={urlArchivo(foto) ?? undefined} alt="" onError={() => setRota(true)} /> : <span>{ini}</span>}</div>
          <div className="pf-card__id">
            <b className="pf-card__name">{nombre || 'Nombre del paciente'}</b>
            <span className="pf-card__meta">{[e?.txt, SEXO[f.sexo], f.nacionalidad.trim()].filter(Boolean).join(' · ')}</span>
            <span className="pf-card__chips">
              {menor && <span className="pf-tag pf-tag--menor"><Icono n="baby" /> Menor de edad</span>}
              {f.docTipo === 'ninguno' && <span className="pf-tag pf-tag--sindoc"><Icono n="file-x" /> Sin documento</span>}
            </span>
          </div>
        </div>
        <dl className="pf-card__dl">
          <div><dt>Documento</dt><dd>{doc}</dd></div>
          <div><dt>Teléfono</dt><dd>{f.telefono || '—'}</dd></div>
          <div><dt>Sangre</dt><dd>{f.tipoSangre !== 'Desconocido' ? f.tipoSangre : '—'}</dd></div>
          <div><dt>Seguro</dt><dd>{f.seguroMedico || '—'}</dd></div>
        </dl>
        {menor && f.tutorNombre.trim() && (
          <div className="pf-card__tutor"><Icono n="shield-check" /><span>Tutor: <b>{f.tutorNombre}</b>{f.tutorParentesco ? ` (${f.tutorParentesco.toLowerCase()})` : ''}{f.tutorTelefono ? ` · ${f.tutorTelefono}` : ''}</span></div>
        )}
      </div>

      <div className="pf-prog">
        <div className={`pf-prog__ring${pct === 100 ? ' is-full' : ''}`} style={{ ['--p' as string]: pct }}><b>{pct}%</b></div>
        <div className="pf-prog__txt"><b>Expediente completo</b><span>{texto}</span></div>
      </div>

      {extra}
      <nav className="pf-rail" aria-label="Pasos del formulario">
        {pasos.map(([id, t, n]) => (
          <a key={id} href={`#pf-${id}`} className={`${activo === id ? 'is-active' : ''}${hecho[id] ? ' is-done' : ''}${id === 'menor' ? ' pf-rail__menor' : ''}`}
            onClick={(ev) => { ev.preventDefault(); ir(id); }}>
            <span>{typeof n === 'number' ? n : <Icono n={n} />}</span> {t}
          </a>
        ))}
      </nav>
    </aside>
  );
}
