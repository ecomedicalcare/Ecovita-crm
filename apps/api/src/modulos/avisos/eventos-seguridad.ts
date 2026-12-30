import { ej, sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { encolar } from './cola';
import { clasificar } from './reglas-seguridad';

/**
 * Avisos de seguridad (av-6, plan §4.5): se leen de la bitácora (sistema.auditoria), donde cada módulo ya anota lo que
 * hace, así ningún módulo tiene que acordarse de avisar. Cada corrida del cron lee desde la última fila vista
 * (`avisos_auditoria_ultimo`): permisos cambiados, borrados para siempre y entradas fuera del horario de la clínica.
 */
const ZONA = 'America/Santo_Domingo';
type Fila = { id: number; accion: string; descripcion: string; quien: string; hora: string; dia: number; ip: string | null };

export async function encolarSeguridad(): Promise<number> {
  const marca = await uno<{ valor: string | null }>(`SELECT valor FROM sistema.configuracion WHERE clave = 'avisos_auditoria_ultimo'`);
  // La primera vez se empieza desde ahora: no se avisa de la historia vieja
  if (!marca) {
    await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, editable_ui) SELECT 'avisos_auditoria_ultimo', coalesce(max(id), 0)::text, 'string', 'avisos', false
      FROM sistema.auditoria ON CONFLICT (clave) DO NOTHING`);
    return 0;
  }
  const desde = (await cfgTexto('avisos_horario_desde', '07:00')).slice(0, 5), hasta = (await cfgTexto('avisos_horario_hasta', '20:00')).slice(0, 5);
  const filas = await sel<Fila>(`SELECT a.id::int AS id, a.accion, coalesce(a.descripcion, '') AS descripcion, a.ip,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = a.usuario_id), 'Sin usuario') AS quien,
      to_char(a.creado_en AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora, extract(isodow FROM a.creado_en AT TIME ZONE '${ZONA}')::int AS dia
    FROM sistema.auditoria a WHERE a.id > :u ORDER BY a.id LIMIT 2000`, { u: Number(marca.valor) || 0 });
  let n = 0;
  for (const f of filas) {
    const c = clasificar(f, desde, hasta);
    if (!c) continue;
    await encolar({ eventoId: `auditoria:${f.id}`, tema: 'seguridad', irregular: c.irregular, titulo: c.titulo,
      cuerpo: `${f.quien} · ${f.hora} · ${f.accion.replace(/_/g, ' ')} (el detalle y la IP, en la bitácora)`, url: '/configuracion/seguridad?s=bitacora' });
    n++;
  }
  if (filas.length) await ej(`UPDATE sistema.configuracion SET valor = :v, actualizado_en = now() WHERE clave = 'avisos_auditoria_ultimo'`, { v: String(filas.at(-1)!.id) });
  return n;
}
