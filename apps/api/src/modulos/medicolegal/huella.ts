import { createHash } from 'node:crypto';
import { s, type R } from './comun';

/**
 * Huellas del documento (dlHashDoc / dlHashCompleto). Entran los IDs del CRM cuando el documento es migrado (legacy) para que
 * los QR ya impresos sigan verificando; la fecha va como la guardaba MySQL (AAAA-MM-DD HH:MM:SS, hora local).
 * La fila debe traer: hid, hpac, htpl (IDs para la huella), ftxt (fecha), contenido_snapshot, firma_paciente, firmante_*,
 * testigo_nombre, firma_testigo, puntos_confirmados, hash_integridad.
 */
const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
const md5 = (t: string) => createHash('md5').update(t, 'utf8').digest('hex');

export function huellaCorta(d: R) {
  return sha([Number(d.hid), Number(d.hpac), Number(d.htpl), s(d.ftxt), s(d.contenido_snapshot), md5(s(d.firma_paciente))].join('|')).slice(0, 12).toUpperCase();
}
export function huellaCompleta(d: R) {
  return sha([Number(d.hid), Number(d.hpac), Number(d.htpl), s(d.ftxt), s(d.contenido_snapshot), sha(s(d.firma_paciente)),
    s(d.firmante_tipo || 'paciente'), s(d.firmante_nombre), s(d.firmante_cedula), s(d.testigo_nombre), sha(s(d.firma_testigo)), s(d.puntos_confirmados)].join('|'));
}
/** true / false según la huella guardada; null si el documento no la tiene (firmado antes de la ronda 40). */
export function integro(d: R): boolean | null {
  const g = s(d.hash_integridad).trim().toLowerCase();
  return g ? g === huellaCompleta(d) : null;
}
/** Columnas que necesitan las huellas (alias d, p, t). */
export const COLS_HUELLA = `coalesce(d.legacy_id, d.id + 1000000) AS hid, coalesce(p.legacy_id, p.id) AS hpac, coalesce(t.legacy_id, t.id) AS htpl,
  to_char(d.fecha_firma AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS ftxt`;
