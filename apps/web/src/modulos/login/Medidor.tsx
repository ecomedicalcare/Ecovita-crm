import type { Requisitos } from './api';

/**
 * Medidor de contraseña = montarMedidor / evaluar de login.js, con los requisitos REALES de Configuraciones › Seguridad
 * (los manda la API): barra de 4 tramos (Débil, Mejorable, Buena, Excelente) y la lista con cada requisito cumplido.
 */
export function evaluar(pwd: string, req: Requisitos, ctx: string[]) {
  const r: Record<string, boolean> = {};
  const min = req.min ? Number(req.min[1]) : 10;
  r.min = pwd.length >= min;
  if (req.mayus) r.mayus = /\p{Lu}/u.test(pwd) && /\p{Ll}/u.test(pwd);
  if (req.num) r.num = /\d/.test(pwd);
  if (req.especial) r.especial = /[^\p{L}\d]/u.test(pwd);
  if (req.datos) {
    const baja = pwd.toLowerCase();
    const partes = ctx.flatMap((v) => (v || '').toLowerCase().split('@')[0]!.split(/[\s._\-@]+/)).filter((t) => t.length >= 4);
    r.datos = pwd.length > 0 && !partes.some((t) => baja.includes(t));
  }
  let n = 0;
  if (pwd.length) {
    n = 1;
    const tipos = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((x) => x.test(pwd)).length;
    if (pwd.length >= min && tipos >= 2) n = 2;
    if (pwd.length >= min + 2 && tipos >= 3) n = 3;
    if (pwd.length >= Math.max(14, min + 4) && tipos >= 3) n = 4;
    if (Object.values(r).some((v) => !v)) n = Math.min(n, 2);
  }
  return { r, n, ok: Object.values(r).every(Boolean) };
}

const ETIQUETAS = ['', 'Débil', 'Mejorable', 'Buena', 'Excelente'];

export function Medidor({ id, pwd, req, ctx }: { id: string; pwd: string; req: Requisitos; ctx: string[] }) {
  const ev = evaluar(pwd, req, ctx);
  return (
    <div className="au-meter" id={id} data-n={ev.n} title={ETIQUETAS[ev.n] || ''}>
      <div className="au-meter__bar">
        <i />
        <i />
        <i />
        <i />
      </div>
      <ul className="au-meter__lista">
        {Object.entries(req).map(([k, v]) => (
          <li key={k} data-k={k} className={ev.r[k] ? 'is-ok' : undefined}>
            {v[0]}
          </li>
        ))}
      </ul>
    </div>
  );
}
