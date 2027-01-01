import { esFraseLarga } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import type { Requisitos } from './api';

/**
 * Medidor de contraseña = montarMedidor / evaluar de login.js, con los requisitos REALES de Configuración › Seguridad
 * (los manda la API): barra de 4 tramos (Débil, Mejorable, Buena, Excelente) y la lista con cada requisito cumplido.
 */
export function evaluar(pwd: string, req: Requisitos, ctx: string[]) {
  const r: Record<string, boolean> = {};
  const min = req.min ? Number(req.min[1]) : 10;
  r.min = pwd.length >= min;
  const frase = esFraseLarga(pwd); // igual que la API: una frase larga no necesita mayúsculas, números ni símbolos
  if (req.mayus) r.mayus = frase || (/\p{Lu}/u.test(pwd) && /\p{Ll}/u.test(pwd));
  if (req.num) r.num = frase || /\d/.test(pwd);
  if (req.especial) r.especial = frase || /[^\p{L}\d]/u.test(pwd);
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
    if (frase) n = 4;
    if (Object.values(r).some((v) => !v)) n = Math.min(n, 2);
  }
  return { r, n, ok: Object.values(r).every(Boolean) };
}

const ETIQUETAS = ['', 'Débil', 'Mejorable', 'Buena', 'Excelente'];

/** Color de cada tramo encendido: rojo, ámbar, verde claro y verde (semánticos del kit). */
const TRAMO = ['', 'bg-destructive', 'bg-aviso', 'bg-ok/70', 'bg-ok'];

export function Medidor({ id, pwd, req, ctx }: { id: string; pwd: string; req: Requisitos; ctx: string[] }) {
  const ev = evaluar(pwd, req, ctx);
  return (
    <div className="-mt-1 grid gap-2" id={id} data-n={ev.n} title={ETIQUETAS[ev.n] || ''}>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <i key={i} className={cn('h-1.5 rounded-full transition-colors', i <= ev.n ? TRAMO[ev.n] : 'bg-border')} />
        ))}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs text-muted-foreground">
        {Object.entries(req).map(([k, v]) => (
          <li key={k} data-k={k} data-ok={ev.r[k] || undefined} className="group inline-flex items-center gap-1.5 transition-colors data-ok:text-ok-texto">
            <span aria-hidden="true" className="size-2 flex-none rounded-full border-2 border-current group-data-ok:bg-current" />
            {v[0]}
          </li>
        ))}
      </ul>
    </div>
  );
}
