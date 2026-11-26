/**
 * Importe que rueda cifra a cifra (pos-1): cada dígito es una tira 0–9 que se desliza hasta su valor con un resorte;
 * los dígitos se identifican desde la derecha para que «99,00 → 100,00» ruede y no salte. Con movimiento reducido,
 * cambia sin animación (lo resuelve el CSS). El lector de pantalla lee el importe entero.
 */
const DIG = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const fmt = (n: number) => n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function Cifras({ valor, prefijo = 'RD$', className = '' }: { valor: number; prefijo?: string; className?: string }) {
  const txt = fmt(valor), chars = [...txt];
  return (
    <span className={`pos-cifras ${className}`} aria-label={`${prefijo} ${txt}`} role="text">
      {prefijo && <small aria-hidden="true">{prefijo}</small>}
      <span aria-hidden="true" className="pos-cifras__n">
        {chars.map((c, i) => {
          const desdeDerecha = chars.length - i;
          if (!/\d/.test(c)) return <span key={`s${desdeDerecha}`} className="pos-cifras__s">{c}</span>;
          return (
            <span key={`d${desdeDerecha}`} className="pos-cifra">
              <span className="pos-cifra__tira" style={{ transform: `translateY(-${Number(c) * 10}%)` }}>
                {DIG.map((d) => <span key={d}>{d}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
