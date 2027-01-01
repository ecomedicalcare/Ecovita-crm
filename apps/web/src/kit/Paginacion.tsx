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
  /** «Ir a» (pm-pager__jump del CRM): aparece cuando hay más de 7 páginas. */
  saltar?: boolean;
  /** En una columna angosta: una cosa debajo de la otra, también en pantalla grande. */
  estrecha?: boolean;
}

export function Paginacion({ pagina, paginas, total, desde, hasta, onIr, saltar, estrecha }: Props) {
  const p = pagina || 1;
  const n = paginas || 1;
  const numeros = [...new Set([1, n, p - 1, p, p + 1])].filter((x) => x >= 1 && x <= n).sort((a, b) => a - b);

  const boton = (contenido: React.ReactNode, destino: number, clase: string, deshabilitado: boolean, etiqueta: string) => (
    <button
      key={`${etiqueta}`}
      type="button"
      // En táctil cada botón mide 48 px (reglas de espaciado E5, 26-dic-2026)
      className={`ck-pg pointer-coarse:size-12 pointer-coarse:text-sm ${clase}`}
      data-p={destino}
      disabled={deshabilitado}
      aria-current={clase === 'is-active' ? 'page' : undefined}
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
    // En el celular la actual ±1 se queda solo con la actual (las flechas llevan a las vecinas): caben a 48 px
    const vecina = x !== p && x !== 1 && x !== n && Math.abs(x - p) === 1;
    items.push(boton(x, x, x === p ? 'is-active' : vecina ? (estrecha ? 'hidden!' : 'max-sm:hidden') : '', false, `Página ${x}`));
    previo = x;
  }

  return (
    <div className={`ck-pager ${estrecha ? 'flex! flex-wrap justify-center text-center' : ''}`}>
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
      <nav className="ck-pager__nav max-w-full flex-wrap pointer-coarse:gap-2" aria-label="Paginación">
        {n > 1 && (
          <>
            {boton(<Icono n="chevron-left" />, p - 1, 'ck-pg--nav', p <= 1, 'Página anterior')}
            {items}
            {boton(<Icono n="chevron-right" />, p + 1, 'ck-pg--nav', p >= n, 'Página siguiente')}
          </>
        )}
      </nav>
      {saltar && n > 7 ? (
        <label className="ck-pager__jump">
          <span>Ir a</span>
          <input
            type="number" min={1} max={n} placeholder={`1–${n}`} className="ck-input" aria-label="Ir a la página"
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              const x = Math.round(Number(e.currentTarget.value));
              if (x >= 1 && x <= n) onIr(x);
            }}
          />
        </label>
      ) : <div />}
    </div>
  );
}
