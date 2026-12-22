import { campoSchema, type CampoPacs } from './campos.js';
import { camposDe, mapearCampos } from './hoja.js';

/**
 * inf-3b (plan-informe-pacs §3): al pasar de la variante normal a la patológica (o al revés) se conserva lo ya llenado.
 * Cada campo de la variante nueva toma el valor del campo del texto actual con el mismo id o, si no, con el mismo nombre
 * y el mismo tipo. Si el valor no cabe en el campo nuevo (otra unidad, otra opción), queda el de la variante.
 */
const clave = (c: CampoPacs) => (c.et ?? '').trim().toLocaleLowerCase('es');

export function conservarCampos(nuevo: string, actual: string): string {
  const viejos = camposDe(actual).filter((c) => c.t !== 'dato');
  if (!viejos.length) return nuevo;
  const porId = new Map(viejos.map((c) => [c.id, c])), porNombre = new Map(viejos.filter(clave).map((c) => [clave(c), c]));
  return mapearCampos(nuevo, (c) => {
    const v = porId.get(c.id) ?? (clave(c) ? porNombre.get(clave(c)) : undefined);
    if (!v || v.t !== c.t) return c;
    if (c.t === 'lista' && v.t === 'lista' && v.v && !c.libre && !c.op.includes(v.v)) return c;
    if ('u' in c && 'un' in v && !c.u.includes(v.un)) return c;
    const r = campoSchema.safeParse({ ...c, v: v.v, ...('un' in v ? { un: v.un } : {}) });
    return r.success ? r.data : c;
  });
}

