import type { IdiomaInfoCert } from '@ecovita/shared';
import { Bandera } from '@/kit';
import './modal.css';

/** Selector de idioma con su bandera (pedido de Carlos): fichas en un riel hondo; se ajustan solas si hay muchos idiomas. */
interface Props { valor: string; idiomas: IdiomaInfoCert[]; onCambiar: (c: string) => void; etiqueta?: string; compacto?: boolean }
export function ElegirIdioma({ valor, idiomas, onCambiar, etiqueta = 'Idioma', compacto }: Props) {
  const mover = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = idiomas[(i + d + idiomas.length) % idiomas.length];
    if (n) { onCambiar(n.codigo); (e.currentTarget.parentElement?.children[(i + d + idiomas.length) % idiomas.length] as HTMLElement | undefined)?.focus(); }
  };
  return (
    <div className={`cx-idiomas${compacto ? ' is-compacto' : ''}`} role="radiogroup" aria-label={etiqueta}>
      {idiomas.map((x, i) => {
        const on = x.codigo === valor;
        return (
          <button type="button" key={x.codigo} role="radio" aria-checked={on} tabIndex={on || (!idiomas.some((y) => y.codigo === valor) && i === 0) ? 0 : -1}
            className={`cx-idioma${on ? ' is-on' : ''}`} onClick={() => onCambiar(x.codigo)} onKeyDown={(e) => mover(e, i)} title={x.nombre_es}>
            <Bandera pais={x.bandera} /><span>{x.nombre}</span>
          </button>);
      })}
    </div>
  );
}
