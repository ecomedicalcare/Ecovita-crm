import { escribir, ponerDatos, type Redaccion } from '../deConsulta/texto';
import { dmy } from '../util';
import type { FormCert } from './estado';

/**
 * Reposo laboral (Carlos, 25-dic-2026): las fechas y el diagnóstico de los campos pasan solos al cuerpo del certificado, en
 * el lugar de [FECHA_INICIO], [FECHA_FIN] y [DIAGNÓSTICO]. Si el médico corrige una parte a mano, esa deja de llenarse sola.
 */
type Dato = Redaccion['tramos'][number]['k'];
const MARCAS: [string, Dato][] = [['[FECHA_INICIO]', 'inicio'], ['[FECHA_FIN]', 'fin'], ['[DIAGNÓSTICO]', 'dx']];
// En inglés la fecha va mes/día/año, como el resto del certificado en ese idioma
const fecha = (v: string, idioma: string) => (v && idioma === 'en' ? `${v.slice(5, 7)}/${v.slice(8, 10)}/${v.slice(0, 4)}` : dmy(v));
const datos = (f: FormCert) => ({ inicio: fecha(f.fi, f.idioma), fin: fecha(f.ff, f.idioma), dx: f.dx.trim().replace(/[.\s]+$/, '') });
const deReposo = (f: FormCert) => f.tipo === 'laboral' && f.incap;

/** El formulario con sus datos puestos en el cuerpo. */
export function llenar(f: FormCert): FormCert {
  if (!deReposo(f)) return f.tramos.length ? { ...f, tramos: [] } : f;
  const tramos = [...f.tramos];
  for (const [marca, k] of MARCAS) {
    for (let a = f.cuerpo.indexOf(marca); a >= 0; a = f.cuerpo.indexOf(marca, a + 1)) if (!tramos.some((x) => a < x.b && a + marca.length > x.a)) tramos.push({ k, a, b: a + marca.length, pre: '' });
  }
  const r = ponerDatos({ s: f.cuerpo, tramos: tramos.sort((x, y) => x.a - y.a) }, datos(f));
  return { ...f, cuerpo: r.s, tramos: r.tramos };
}

/** Un cambio del formulario: lo escrito en el cuerpo se respeta; un dato del reposo se cambia en su lugar. */
export function cambiar(f: FormCert, c: Partial<FormCert>): FormCert {
  if (c.cuerpo !== undefined) {
    const r = escribir({ s: f.cuerpo, tramos: f.tramos }, c.cuerpo);
    return { ...f, ...c, cuerpo: r.s, tramos: r.tramos };
  }
  const n = { ...f, ...c };
  return 'dx' in c || 'fi' in c || 'ff' in c ? llenar(n) : n;
}

/** Lo que dicen los campos y el texto no, por haberlo corregido a mano: se avisa antes de firmar, como en la licencia. */
export const diferencias = (f: FormCert) => (deReposo(f) ? Object.values(datos(f)).filter((x) => x && !f.cuerpo.includes(x)).map((x) => `El texto no dice «${x}».`) : []);

/** Un certificado guardado: dónde está cada dato en su texto. Lo que no se encuentra se corrige a mano, como antes. */
export function ubicar(f: FormCert): FormCert {
  if (!deReposo(f) || !['es', 'en'].includes(f.idioma)) return f;
  const v = datos(f), tramos: Redaccion['tramos'] = [];
  let desde = 0;
  for (const k of ['inicio', 'fin'] as const) {
    const a = v[k] ? f.cuerpo.indexOf(v[k], desde) : -1;
    if (a < 0) continue;
    desde = a + v[k].length;
    tramos.push({ k, a, b: desde, pre: '' });
  }
  const m = v.dx ? /(?:diagnóstico de|diagnosis of)\s+/i.exec(f.cuerpo.slice(desde)) : null, a = m ? desde + m.index + m[0].length : -1;
  if (a >= 0 && f.cuerpo.startsWith(v.dx, a)) tramos.push({ k: 'dx', a, b: a + v.dx.length, pre: '' });
  return { ...f, tramos };
}
