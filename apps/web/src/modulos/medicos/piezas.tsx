import { useState, type ReactNode } from 'react';
import { TIPOS_CONSULTA_HC } from '@ecovita/shared';
import { Icono, parseDT } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import '@/kit/estilos/modulos/medicos.css';

/** Piezas del módulo Médicos (md-av, estados de cita, tipo de consulta, cabecera de cada pestaña). */
export const may = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
export const fechaLarga = (s: string | null | undefined) => {
  const d = parseDT(s ?? '');
  return d ? may(d.toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '')) : '—';
};
export const hora = (s: string | null | undefined) => {
  const d = parseDT(s ?? '');
  return d ? d.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([ap])\.?\s?m\.?/i, ' $1m') : '';
};
export const hoyIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());

const ESTADOS: Record<string, [string, string]> = {
  pendiente: ['Pendiente', 'warn'], confirmada: ['Confirmada', 'info'], completada: ['Completada', 'ok'], cancelada: ['Cancelada', 'danger'], no_show: ['No asistió', 'viol'],
};
export const EstadoCita = ({ e }: { e: string }) => {
  const [t, c] = ESTADOS[e] ?? [may(e), ''];
  return <span className={`ck-tag${c ? ` ck-tag--${c}` : ''}`}>{t}</span>;
};
export const tipoConsulta = (k: string) => {
  const [l, ico, c] = TIPOS_CONSULTA_HC[k] ?? TIPOS_CONSULTA_HC.consulta!;
  return { l, ico, c };
};

/** Foto del médico o del paciente (servida por el CRM) o sus iniciales, con el color del sexo. */
export function Avatar({ foto, nombre, sexo, tam = 'md' }: { foto: string | null; nombre: string; sexo: string | null; tam?: 'sm' | 'md' | 'lg' }) {
  const [rota, setRota] = useState(false);
  const ini = nombre.replace(/^(Dra?\.)\s+/, '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  return (
    <span className={`md-av md-av--${tam}`} data-sexo={String(sexo ?? '').toUpperCase()}>
      {foto && !rota ? <img src={urlArchivo(foto) ?? undefined} alt="" loading="lazy" onError={() => setRota(true)} /> : <span>{ini || '?'}</span>}
    </span>
  );
}

/** Cabecera de cada pestaña de la ficha (md-pane__head). */
export function Cabeza({ ico, titulo, sub, extra }: { ico: string; titulo: string; sub?: ReactNode; extra?: ReactNode }) {
  return (
    <div className="md-pane__head">
      <div className="md-pane__title">
        <span className="md-pane__ico"><Icono n={ico} /></span>
        <div><h3>{titulo}</h3>{sub && <p>{sub}</p>}</div>
      </div>
      {extra && <div className="md-pane__acts">{extra}</div>}
    </div>
  );
}

/** Caja de la ficha con título, contador y contenido (md-box). */
export function Caja({ ico, titulo, n, ancho, children }: { ico: string; titulo: string; n?: number; ancho?: boolean; children: ReactNode }) {
  return (
    <section className={`md-box${ancho ? ' md-box--wide' : ''}`}>
      <h4><Icono n={ico} /> {titulo}{n !== undefined && <span className="md-count">{n}</span>}</h4>
      {children}
    </section>
  );
}

export const Vacia = ({ ico, txt }: { ico: string; txt: string }) => <p className="md-box__vacio"><Icono n={ico} /> {txt}</p>;
