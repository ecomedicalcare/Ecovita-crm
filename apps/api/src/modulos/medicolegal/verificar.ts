import type { VerificacionDl } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { baseUrl } from '../docmed/envio';
import { JOINS, codigoDoc, numDesdeCodigo, numDoc, porNumero, s, type R } from './comun';
import { COLS_HUELLA, huellaCorta, integro } from './huella';

/**
 * Verificación pública (documentos_legales_verificar.php) — lo mínimo: tipo, código, iniciales del paciente, procedimiento,
 * médico, «Representante legal», fecha, estado y 16 caracteres del SHA-256. Nunca nombre completo, cédula, firmas ni texto.
 */
export const urlVerificar = (origen: string, codigo: string, huella: string) => `${baseUrl(origen)}/validar/medico-legal?c=${encodeURIComponent(codigo)}&h=${huella}`;
const intentos = new Map<string, number[]>();
function limite(ip: string) {
  const ahora = Date.now(), l = (intentos.get(ip) ?? []).filter((t) => ahora - t < 600_000);
  l.push(ahora); intentos.set(ip, l);
  if (intentos.size > 5000) intentos.clear();
  return l.length <= 30;
}
const iniciales = (t: string) => t.trim().split(/\s+/).filter(Boolean).map((w) => `${[...w][0]!.toUpperCase()}.`).join(' ');

export async function verificar(codigo: string, h0: string, ip: string): Promise<VerificacionDl> {
  const clinica = (await cfgTexto('clinic_name', 'ECOMEDICC')) || 'ECOMEDICC';
  const huella = h0.replace(/[^A-Za-z0-9]/g, '').toUpperCase(), num = numDesdeCodigo(codigo);
  if (!limite(ip) || !num || !huella) return { resultado: 'invalido', clinica, doc: null };
  const { w, p } = porNumero(num);
  const d = await uno<R>(`SELECT d.id, d.legacy_id, d.estado, to_char(d.fecha_firma AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS ff, d.contenido_snapshot, d.firma_paciente, d.procedimiento, to_char(d.revocado_at AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS rv,
      d.hash_integridad, d.firmante_tipo, d.firmante_nombre, d.firmante_cedula, d.testigo_nombre, d.firma_testigo, d.puntos_confirmados, ${COLS_HUELLA},
      t.nombre AS tipo_doc, p.nombre, coalesce(p.apellido,'') AS apellido, trim(coalesce(m.nombre,'') || ' ' || coalesce(m.apellido,'')) AS medico
    ${JOINS} WHERE ${w} AND d.deleted_at IS NULL AND d.estado <> 'pendiente' LIMIT 1`, p);
  if (!d) return { resultado: 'invalido', clinica, doc: null };
  const real = codigoDoc(numDoc(d), d.ff), limpio = (x: string) => x.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const alterado = limpio(codigo) !== limpio(real) || huellaCorta(d) !== huella || integro(d) === false;
  const resultado = alterado ? 'alterado' : d.estado === 'anulado' ? 'anulado' : d.rv ? 'revocado' : 'valido';
  if (alterado) return { resultado, clinica, doc: null };
  return { resultado, clinica, doc: { tipo: s(d.tipo_doc), codigo: real, paciente: iniciales(`${s(d.nombre)} ${s(d.apellido)}`), procedimiento: s(d.procedimiento).trim(),
    medico: s(d.medico), representante: d.firmante_tipo === 'representante', fecha: (d.ff as string) ?? null, revocado: (d.rv as string) ?? null,
    estado: resultado === 'revocado' ? 'Revocado' : s(d.estado).replace(/^./, (x) => x.toUpperCase()), sha: s(d.hash_integridad).slice(0, 16) } };
}
