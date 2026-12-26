import { CLAVES_RECORRIDO, esPerfilDash, leToca, perfilAutomatico, type ClaveRecorrido, type PanelRecorridos, type PersonaRecorridos, type RecorridoDePersona } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { ajustesGlobo } from './globo-ajustes';
import { publicosDelPanel, veRecorrido } from './recorridos';
import { ajustesRecorridos, soloSuper } from './recorridos-ajustes';

/**
 * eco-11 (Carlos, 26-dic-2026: «que usuario culmino su recorrido») · Cada persona activa con los recorridos que le tocan según
 * sus permisos: sobre esos se calcula su avance. Los apagados no cuentan.
 */
interface Persona { id: number; nombre: string; rol: string; vista: string | null; medico: boolean; permisos: string[] }
interface Hecho { usuario_id: number; clave: ClaveRecorrido; paso: number; total: number; sirvio: boolean | null; de_equipo: boolean; terminado: string | null; ultima: string }
const RD = (c: string) => `to_char(${c} AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI')`;

export async function leerRecorridos(): Promise<PanelRecorridos> {
  const [ajustes, globo, gente, hechos] = await Promise.all([
    ajustesRecorridos(), ajustesGlobo(),
    sel<Persona>(`SELECT u.id::int, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre, u.rol, p.vista,
        EXISTS (SELECT 1 FROM clinico.medicos m WHERE m.usuario_id = u.id AND m.activo AND m.deleted_at IS NULL) AS medico,
        ARRAY(SELECT x.permiso FROM seguridad.usuario_permisos x WHERE x.usuario_id = u.id) AS permisos
      FROM seguridad.usuarios u LEFT JOIN seguridad.usuario_panel p ON p.usuario_id = u.id WHERE u.activo AND u.deleted_at IS NULL ORDER BY lower(u.nombre), u.id`),
    sel<Hecho>(`SELECT usuario_id::int, clave, paso::int, total::int, sirvio, de_equipo, ${RD('terminado_en')} AS terminado, ${RD('actualizado_en')} AS ultima FROM sistema.eco_recorridos`),
  ]);
  const de = new Map<string, Hecho>(hechos.map((h) => [`${h.usuario_id}.${h.clave}`, h])), activos = CLAVES_RECORRIDO.filter((k) => !ajustes.apagados.includes(k));
  const personas = gente.map((u): PersonaRecorridos => {
    const q = { uid: u.id, claims: { sub: String(u.id), rol: u.rol, permisos: u.permisos } } as unknown as Quien;
    const propio = esPerfilDash(u.vista) ? u.vista : perfilAutomatico(u.rol, u.medico), suyos = publicosDelPanel(propio, u.rol);
    const recorridos = activos.filter((k) => veRecorrido(q, k)).map((k): RecorridoDePersona => {
      const h = de.get(`${u.id}.${k}`);
      return { clave: k, estado: h?.terminado ? 'terminado' : h ? 'a_medias' : 'sin_ver', obligatorio: leToca(ajustes.obligatorios[k], suyos), fecha: h ? (h.terminado ?? h.ultima) : null,
        paso: h?.paso ?? 0, total: h?.total ?? 0, sirvio: h?.sirvio ?? null, de_equipo: !!h?.de_equipo };
    });
    const fechas = recorridos.flatMap((r) => (r.fecha ? [r.fecha] : [])).sort();
    return { id: u.id, nombre: u.nombre, publico: propio === 'general' ? ([...suyos][0] ?? null) : propio, ultima: fechas.at(-1) ?? null, recorridos };
  });
  return { ajustes, sinGlobo: globo.modo === 'apagado', personas };
}

/** El archivo se arma en el navegador con lo mismo que se ve; aquí queda anotado quién lo sacó. */
export async function exportarRecorridos(q: Quien, p: Peticion): Promise<PanelRecorridos & { mensaje: string }> {
  soloSuper(q);
  const r = await leerRecorridos();
  await registrarLog(q.uid, 'exportar', 'configuracion', `Eco: exportó los recorridos de ${r.personas.length} personas`, p);
  return { ...r, mensaje: 'Archivo listo.' };
}
