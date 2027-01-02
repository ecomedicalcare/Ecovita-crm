import { esSecreto, type CambioCfg } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { guardarSecreto, leerSecreto } from '../../lib/secretos';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { cfgPuede, err, olvidarTodo, type Quien } from './comun';

/**
 * setCfg() del CRM con memoria: escribe solo lo que cambió y deja en la bitácora (sistema.auditoria) el valor de antes y
 * el de después de cada clave, con la pestaña en la acción (`cfg:<tab>`). Con eso el centro muestra «Últimos cambios» y
 * puede deshacer uno (vuelve a poner los valores de antes) sin una tabla nueva. Las imágenes viejas no se borran al
 * reemplazarlas, para que deshacer las recupere.
 */
export interface FilaCfg { clave: string; valor: string; tipo: 'string' | 'int' | 'bool' | 'json' | 'text' }

export async function ponerCfg(q: Quien, tab: string, filas: FilaCfg[], desc: string, p: Peticion): Promise<number> {
  if (!filas.length) return 0;
  const antes = new Map((await sel<{ clave: string; valor: string | null }>('SELECT clave, valor FROM sistema.configuracion WHERE clave IN (:c)',
    { c: filas.map((f) => f.clave) })).map((r) => [r.clave, esSecreto(r.clave) ? leerSecreto(r.valor ?? '', r.clave) : (r.valor ?? '')]));
  // pap-5: las citas borradas tienen un solo plazo, el de su pestaña de la Papelera; se compara y se guarda allí, también al deshacer
  const plazo = filas.some((f) => f.clave === 'papelera_citas_dias') && await uno<{ dias: number }>("SELECT dias FROM sistema.papelera_plazos WHERE pestana = 'agenda'");
  if (plazo) antes.set('papelera_citas_dias', String(plazo.dias));
  const cambian = filas.filter((f) => (antes.get(f.clave) ?? null) !== f.valor);
  if (!cambian.length) return 0;
  await tx(async (t) => {
    for (const f of cambian) {
      await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
        VALUES (:clave, :valor, :tipo, :cat, now(), :uid)
        ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = now(), actualizado_por = EXCLUDED.actualizado_por`,
      { clave: f.clave, valor: esSecreto(f.clave) ? guardarSecreto(f.valor) : f.valor, tipo: f.tipo, cat: tab, uid: q.uid || null }, t);
      if (f.clave === 'papelera_citas_dias') await ej(`INSERT INTO sistema.papelera_plazos (pestana, dias, actualizado_por) VALUES ('agenda', :d, :u)
        ON CONFLICT (pestana) DO UPDATE SET dias = EXCLUDED.dias, actualizado_en = now(), actualizado_por = EXCLUDED.actualizado_por`, { d: Number(f.valor) || 30, u: q.uid || null }, t);
    }
  });
  olvidarTodo();
  await registrarLog(q.uid, `cfg:${tab}`, 'configuracion', desc, p, {
    // Los secretos (contraseña SMTP, tokens) nunca quedan escritos en la bitácora
    antes: Object.fromEntries(cambian.map((f) => [f.clave, esSecreto(f.clave) ? '•••' : antes.has(f.clave) ? antes.get(f.clave)! : null])),
    nuevos: Object.fromEntries(cambian.map((f) => [f.clave, esSecreto(f.clave) ? '•••' : f.valor])),
  });
  return cambian.length;
}

type Fila = { id: number; fecha: string; por: string; accion: string; descripcion: string; antes: Record<string, string | null> | null; despues: Record<string, string> | null };

/** Últimos cambios de Configuraciones (de lo que esta persona puede configurar). */
export async function ultimosCambios(q: Quien, limite = 8): Promise<CambioCfg[]> {
  const r = await sel<Fila>(`SELECT a.id::int, to_char(a.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = a.usuario_id), '') AS por,
      a.accion, a.descripcion, a.antes, a.despues
    FROM sistema.auditoria a WHERE a.modulo = 'configuracion' AND a.accion LIKE 'cfg:%' AND a.deleted_at IS NULL
    ORDER BY a.creado_en DESC, a.id DESC LIMIT 40`);
  return r.filter((x) => cfgPuede(q, x.accion.slice(4))).slice(0, limite).map((x) => ({
    id: x.id, fecha: x.fecha, por: x.por, descripcion: x.descripcion, claves: Object.keys(x.despues ?? {}),
    deshacer: !!x.antes && !x.descripcion.startsWith('Deshecho') && !Object.keys(x.despues ?? {}).some(esSecreto),
  }));
}

/** Deshacer un cambio: vuelve a poner los valores de antes, si nadie los cambió después. */
export async function deshacerCambio(q: Quien, id: unknown, p: Peticion, antes?: (tab: string) => Promise<void>) {
  const a = await uno<Fila>(`SELECT id::int, '' AS fecha, '' AS por, accion, descripcion, antes, despues FROM sistema.auditoria
    WHERE id = :id AND modulo = 'configuracion' AND accion LIKE 'cfg:%' AND deleted_at IS NULL`, { id: Number(id) || 0 });
  if (!a || !a.antes || !a.despues) throw err('Ese cambio ya no se puede deshacer.', 404, 'no_encontrado');
  const tab = a.accion.slice(4);
  if (Object.keys(a.despues).some(esSecreto)) throw err('Un cambio de contraseña o token no se puede deshacer: vuelve a escribirlo.', 409, 'conflicto');
  if (!cfgPuede(q, tab)) throw err('No tienes permiso para configurar esta sección. Contacta al superadministrador.', 403, 'sin_permiso');
  await antes?.(tab);
  const claves = Object.keys(a.despues);
  const hoy = new Map((await sel<{ clave: string; valor: string | null; tipo: string }>('SELECT clave, valor, tipo FROM sistema.configuracion WHERE clave IN (:c)',
    { c: claves })).map((r) => [r.clave, r]));
  const movidas = claves.filter((k) => (hoy.get(k)?.valor ?? '') !== (a.despues![k] ?? ''));
  if (movidas.length) throw err('Esos ajustes se volvieron a cambiar después; deshaz primero los cambios más recientes.', 409, 'conflicto');
  const n = await ponerCfg(q, tab, claves.map((k) => ({ clave: k, valor: a.antes![k] ?? '', tipo: (hoy.get(k)?.tipo ?? 'string') as FilaCfg['tipo'] })),
    `Deshecho: ${a.descripcion}`.slice(0, 300), p);
  return { mensaje: n ? 'Cambio deshecho.' : 'No había nada que deshacer.' };
}
