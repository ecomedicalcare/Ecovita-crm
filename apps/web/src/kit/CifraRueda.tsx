/**
 * Cifra que rueda (pos-1, idea «Encargo» que mandó Carlos): cada dígito es una ruedita que gira hasta su número nuevo con
 * un resorte; comas, puntos y el prefijo quedan quietos. Las columnas se ordenan desde la derecha, así el centavo sigue
 * siendo el mismo al crecer la cifra y solo «entra» la columna nueva. El lector de pantalla oye el texto completo.
 * Con movimiento reducido (o «Animaciones: apagadas» en Personalizar) cambia sin girar (lo resuelve el CSS).
 */
const DIGITOS = '0123456789';

export function CifraRueda({ texto, className }: { texto: string; className?: string }) {
  const chars = [...texto];
  return (
    <span className={`ck-rueda${className ? ` ${className}` : ''}`} aria-label={texto} role="text">
      {chars.map((c, i) => {
        const k = chars.length - i; // clave desde la derecha
        return DIGITOS.includes(c)
          ? <span key={`d${k}`} className="ck-rueda__col" aria-hidden="true"><span className="ck-rueda__pila" style={{ ['--d' as string]: Number(c) }}>
              {[...DIGITOS].map((n) => <span key={n}>{n}</span>)}</span></span>
          : <span key={`s${k}`} className="ck-rueda__sep" aria-hidden="true">{c}</span>;
      })}
    </span>
  );
}
