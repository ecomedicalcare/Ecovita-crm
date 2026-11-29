import { SEVERIDADES, SIGNOS, TIPOS_CONSULTA, banderaSigno, type AlergiaHc, type ClaveSigno, type Signos } from '@ecovita/shared';
import { Icono, iniciales, nf, parseDT } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import '@/kit/estilos/modulos/historia.css';

/** Utilidades de la pantalla de Historia clínica (las de historia-clinica.js del CRM). */
export const sexoTxt = (s: string | null | undefined) => ({ M: 'Masculino', F: 'Femenino' })[String(s ?? '').toUpperCase()] ?? '';
export const nombreDe = (p: { nombre?: string | null; apellido?: string | null } | null | undefined) => (p ? [p.nombre, p.apellido].filter(Boolean).join(' ') : '');
export const tipoI = (k: string | null | undefined) => {
  const t = TIPOS_CONSULTA[k ?? ''] ?? TIPOS_CONSULTA.consulta!;
  return { l: t[0], ico: t[1], c: t[2] };
};
export const sevI = (k: string | null | undefined) => {
  const s = SEVERIDADES[k ?? ''] ?? SEVERIDADES.leve!;
  return { l: s[0], c: s[1] };
};
const may = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
export const fechaLarga = (s: string | null | undefined) => {
  const d = parseDT(s);
  return d ? may(d.toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })) : '';
};
export const hora = (s: string | null | undefined) => {
  const d = parseDT(s);
  return d ? d.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([ap])\.?\s?m\.?/i, ' $1. m.') : '';
};
export const dias = (a: string | null | undefined, b: string | null | undefined) => {
  const x = parseDT(a), y = parseDT(b);
  return x && y ? Math.round((x.getTime() - y.getTime()) / 864e5) : null;
};
export function lapso(d: number | null) {
  if (d == null) return '';
  d = Math.abs(d);
  if (d < 1) return 'el mismo día';
  if (d < 14) return `${d} ${d === 1 ? 'día' : 'días'}`;
  if (d < 60) return `${Math.round(d / 7)} semanas`;
  if (d < 730) return `${Math.round(d / 30)} meses`;
  return `${Math.round(d / 365)} años`;
}
export const sumarDias = (hoy: string, n: number) => {
  const d = new Date(`${hoy}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Fecha y hora de Santo Domingo (UTC−4, sin horario de verano) para un <input type="datetime-local">: la del centro, no la del equipo. */
export const ahoraLocal = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 16);
export const svFmt = (k: ClaveSigno | 'imc', v: number | null | undefined) =>
  v == null ? '—' : Number(v).toLocaleString('es-DO', { maximumFractionDigits: k === 'imc' ? 1 : SIGNOS[k][6] });
export const paTxt = (s: Partial<Signos> | null | undefined) =>
  s?.presion_sistolica ? `${nf(s.presion_sistolica, 0)}/${s.presion_diastolica ? nf(s.presion_diastolica, 0) : '—'}` : '—';
export { banderaSigno };

/** Flecha de cambio respecto de la consulta anterior. */
export function Flecha({ a, b, dec }: { a: number | null | undefined; b: number | null | undefined; dec?: number }) {
  if (a == null || b == null) return null;
  const f = dec ? 10 : 1;
  const d = Math.round((a - b) * f) / f;
  if (!d) return <span className="hc-d hc-d--eq"><Icono n="equal" /> igual</span>;
  return <span className={`hc-d ${d > 0 ? 'hc-d--up' : 'hc-d--dn'}`}><Icono n={d > 0 ? 'trending-up' : 'trending-down'} /> {d > 0 ? '+' : ''}{nf(d, dec ? 1 : 0)}</span>;
}

/** Avatar con foto (desde el CRM mientras convivan) o iniciales, del color del sexo. */
export function Avatar({ p, grande }: { p: { nombre?: string | null; apellido?: string | null; sexo?: string | null; foto?: string | null }; grande?: boolean }) {
  const foto = p.foto ? urlArchivo(p.foto) : null;
  return (
    <span className={`hc-av${grande ? ' hc-av--lg' : ''}`} data-sexo={String(p.sexo ?? '').toUpperCase()}>
      {foto && <img src={foto} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} />}
      {iniciales(nombreDe(p))}
    </span>
  );
}

/* Alergia ↔ medicamento: el agente o su familia aparece en el nombre / principio activo */
const FAMILIAS: Record<string, string[]> = {
  penicilina: ['penicil', 'amoxic', 'ampicil', 'dicloxacil', 'oxacil', 'piperacil', 'benzatin', 'augmentin', 'clavul'],
  cefalosporina: ['cef', 'cefa'], sulfa: ['sulfa', 'trimetoprim', 'bactrim'],
  aines: ['ibuprof', 'naprox', 'diclofen', 'ketorol', 'aspirin', 'acetilsalic', 'meloxic', 'piroxic', 'indometac', 'celecox', 'nimesul', 'ketoprof'],
  aine: ['ibuprof', 'naprox', 'diclofen', 'ketorol', 'aspirin', 'acetilsalic', 'meloxic', 'piroxic'], ibuprofeno: ['ibuprof'], aspirina: ['aspirin', 'acetilsalic'],
  metamizol: ['metamizol', 'dipiron'], quinolona: ['floxac'], macrolido: ['tromicin', 'eritromic'], codeina: ['codein', 'opio', 'tramad'], yodo: ['yod', 'contraste'],
};
export const norm = (s: string | null | undefined) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function alergiaDe(medTxt: string, alergias: AlergiaHc[], activa: boolean): AlergiaHc | null {
  if (!activa) return null;
  const m = norm(medTxt);
  if (!m) return null;
  for (const a of alergias) {
    if (!['medicamento', 'otra', 'contraste'].includes(a.tipo)) continue;
    const ag = norm(a.agente);
    const claves = [ag, ...ag.split(/[\s,()/]+/).filter((w) => w.length >= 4)];
    Object.entries(FAMILIAS).forEach(([f, ls]) => { if (ag.includes(f)) claves.push(...ls); });
    if (claves.some((k) => k && k.length >= 3 && m.includes(k))) return a;
  }
  return null;
}

/** Encabezado de una pestaña del expediente (hc-pane__head). */
export function CabezaPane({ ico, titulo, sub, cta }: { ico: string; titulo: string; sub?: React.ReactNode; cta?: React.ReactNode }) {
  return (
    <div className="hc-pane__head">
      <div className="hc-pane__title">
        <span className="hc-pane__ico"><Icono n={ico} /></span>
        <div><h3>{titulo}</h3>{sub ? <p>{sub}</p> : null}</div>
      </div>
      {cta ? <div className="hc-pane__cta">{cta}</div> : null}
    </div>
  );
}
export const errorDe = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo conectar con el servidor.');
