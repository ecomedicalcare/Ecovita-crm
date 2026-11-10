import { nf } from './formato';
import { Icono } from './Icono';

/**
 * Paginación = CK.pager(nav, info, d, onGo) del CRM, dentro de .ck-pager:
 * «Mostrando a–b de n» + botones: anterior, primera, la actual ±1, última, «…» en los saltos, siguiente.
 */
interface Props {
  pagina: number;
  paginas: number;
  total: number;
  desde: number;
  hasta: number;
  onIr: (pagina: number) => void;
}

export function Paginacion({ pagina, paginas, total, desde, hasta, onIr }: Props) {
  const p = pagina || 1;
  const n = paginas || 1;
  const numeros = [...new Set([1, n, p - 1, p, p + 1])].filter((x) => x >= 1 && x <= n).sort((a, b) => a - b);

  const boton = (contenido: React.ReactNode, destino: number, clase: string, deshabilitado: boolean, etiqueta: string) => (
    <button
      key={`${etiqueta}`}
      type="button"
      className={`ck-pg ${clase}`}
      data-p={destino}
      disabled={deshabilitado}
      aria-label={etiqueta}
      onClick={() => onIr(destino)}
    >
      {contenido}
    </button>
  );

  const items: React.ReactNode[] = [];
  let previo = 0;
  for (const x of numeros) {
    if (previo && x - previo > 1)
      items.push(
        <span key={`gap${x}`} className="ck-pg ck-pg--gap">
          …
        </span>,
      );
    items.push(boton(x, x, x === p ? 'is-active' : '', false, `Página ${x}`));
    previo = x;
  }

  return (
    <div className="ck-pager">
      <div className="ck-pager__info">
        {total ? (
          <>
            Mostrando{' '}
            <b>
              {nf(desde)}–{nf(hasta)}
            </b>{' '}
            de <b>{nf(total)}</b>
          </>
        ) : (
          'Sin registros'
        )}
      </div>
      <nav className="ck-pager__nav" aria-label="Paginación">
        {n > 1 && (
          <>
            {boton(<Icono n="chevron-left" />, p - 1, 'ck-pg--nav', p <= 1, 'Página anterior')}
            {items}
            {boton(<Icono n="chevron-right" />, p + 1, 'ck-pg--nav', p >= n, 'Página siguiente')}
          </>
        )}
      </nav>
      <div />
    </div>
  );
}
