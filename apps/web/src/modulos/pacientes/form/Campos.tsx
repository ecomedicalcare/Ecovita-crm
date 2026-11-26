import type { ReactNode } from 'react';
import { Icono } from '@/kit';
import '@/kit/estilos/modulos/pacientes-form.css';

/** Piezas del formulario «carnet en vivo» (pacientes-form.css · pf-*): campo con etiqueta flotante, segmento y fichas. */
interface PropsCampo {
  id: string;
  label: ReactNode;
  valor: string;
  poner: (v: string) => void;
  tipo?: string;
  max?: number;
  mono?: boolean;
  ico?: string;
  completo?: boolean;
  area?: number;
  lista?: string;
  modo?: 'numeric' | 'tel' | 'email' | 'text';
  extra?: ReactNode;
  clase?: string;
  autoFocus?: boolean;
  maxFecha?: string;
}

export function Campo({ id, label, valor, poner, tipo = 'text', max, mono, ico, completo, area, lista, modo, extra, clase = '', autoFocus, maxFecha }: PropsCampo) {
  const cls = `pf-in${mono ? ' pf-in--mono' : ''}`;
  return (
    <div className={`pf-field${ico ? ' pf-field--ico' : ''}${completo ? ' pf-field--full' : ''} ${clase}`}>
      {ico && <Icono n={ico} />}
      {area ? <textarea id={id} className={cls} rows={area} maxLength={max} placeholder=" " value={valor} onChange={(e) => poner(e.target.value)} />
        : <input id={id} className={cls} type={tipo} maxLength={max} placeholder=" " value={valor} list={lista} inputMode={modo} autoComplete="off" max={maxFecha}
            autoFocus={autoFocus} onChange={(e) => poner(e.target.value)} />}
      <label htmlFor={id}>{label}</label>
      {extra}
    </div>
  );
}

export function Selector({ id, label, valor, poner, opciones, completo }: { id: string; label: string; valor: string; poner: (v: string) => void; opciones: [string, string][]; completo?: boolean }) {
  return (
    <div className={`pf-field${completo ? ' pf-field--full' : ''}`}>
      <select id={id} className="pf-in" value={valor} onChange={(e) => poner(e.target.value)}>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      <label htmlFor={id} className="is-fixed">{label}</label>
    </div>
  );
}

/** Segmento de 3 (sexo, tipo de documento): radios accesibles con el color de cada opción. */
export function Segmento({ nombre, valor, poner, opciones, clase = '' }: { nombre: string; valor: string; poner: (v: string) => void; opciones: [string, string, string, string?][]; clase?: string }) {
  return (
    <div className={`pf-seg pf-seg--3 ${clase}`} role="radiogroup" aria-label={nombre}>
      {opciones.map(([v, ico, t, mod]) => (
        <label key={v} className={`pf-seg__opt${mod ? ` pf-seg__opt--${mod}` : ''}`}>
          <input type="radio" name={nombre} value={v} checked={valor === v} onChange={() => poner(v)} />
          <span><Icono n={ico} /> {t}</span>
        </label>
      ))}
    </div>
  );
}

export function Fichas({ nombre, valor, poner, opciones, clase = '', ico }: { nombre: string; valor: string; poner: (v: string) => void; opciones: [string, string][]; clase?: string; ico?: (v: string) => string | null }) {
  return (
    <div className={`pf-chips ${clase}`} role="radiogroup" aria-label={nombre}>
      {opciones.map(([v, t]) => {
        const i = ico?.(v);
        return (
          <label key={v} className={`pf-chip${v === 'Desconocido' ? ' pf-chip--wide' : ''}`}>
            <input type="radio" name={nombre} value={v} checked={valor === v} onChange={() => poner(v)} />
            <span>{i && <Icono n={i} />}{t}</span>
          </label>
        );
      })}
    </div>
  );
}

export function Paso({ id, n, ico, titulo, sub, hecho, clase = '', extra, children }: { id: string; n?: number; ico?: string; titulo: string; sub: ReactNode; hecho?: boolean; clase?: string; extra?: ReactNode; children?: ReactNode }) {
  return (
    <section className={`pf-step${hecho ? ' is-done' : ''} ${clase}`} id={`pf-${id}`} data-step={id}>
      <header className="pf-step__head">
        <span className={`pf-step__n${ico ? ' pf-step__n--ico' : ''}`}>{ico ? <Icono n={ico} /> : n}</span>
        <div><h2>{titulo}</h2><p>{sub}</p></div>
        {extra ?? (n !== undefined && <span className="pf-step__ok" aria-hidden="true"><Icono n="check" /></span>)}
      </header>
      {children}
    </section>
  );
}
