import { randomBytes } from 'node:crypto';
import { rutaValidar, type VerificacionDl } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { mascaraNombre } from '@/lib/validacion';
import { cfgTexto } from '../acceso/config';
import { baseUrl } from '../docmed/envio';
import { JOINS, codigoDoc, numDesdeCodigo, numDoc, porNumero, s, type R } from './comun';
import { COLS_HUELLA, huellaCorta, integro } from './huella';

/**
 * Verificación pública — lo mínimo (qr-1): tipo, código, iniciales del paciente, médico, «Representante legal», fecha,
 * estado y 16 caracteres del SHA-256. Nunca el procedimiento, el nombre completo, la cédula, las firmas ni el texto.
 * El QR nuevo lleva un código opaco (token_pub, migración 127); el viejo ?c=DL-…&h=HUELLA sigue validando. El límite y
 * la bitácora los pone la ruta (lib/validacion).
 */
export async function urlVerificar(origen: string, id: number) {
  const r = await uno<{ t: string }>(`UPDATE documentos.medico_legales SET token_pub = coalesce(token_pub, :nuevo) WHERE id = :id RETURNING token_pub AS t`,
    { id, nuevo: randomBytes(16).toString('hex') });
  return r ? `${baseUrl(origen)}${rutaValidar('medico-legal', r.t)}` : '';
}

/** token: el código opaco del QR nuevo; o codigo + huella (h0) del QR viejo. */
export async function verificar(codigo: string, h0: string): Promise<VerificacionDl> {
  const clinica = (await cfgTexto('clinic_name', 'Ecognia')) || 'Ecognia';
  const opaco = /^[a-f0-9]{32}$/.test(codigo.trim().toLowerCase()) ? codigo.trim().toLowerCase() : '';
  const huella = h0.replace(/[^A-Za-z0-9]/g, '').toUpperCase(), num = numDesdeCodigo(codigo);
  if (!opaco && (!num || !huella)) return { resultado: 'invalido', clinica, doc: null };
  const { w, p } = opaco ? { w: 'd.token_pub = :tok', p: { tok: opaco } } : porNumero(num);
  const d = await uno<R>(`SELECT d.id, d.legacy_id, d.estado, to_char(d.fecha_firma AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS ff, d.contenido_snapshot, d.firma_paciente, d.procedimiento, to_char(d.revocado_at AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS rv,
      d.hash_integridad, d.firmante_tipo, d.firmante_nombre, d.firmante_cedula, d.testigo_nombre, d.firma_testigo, d.puntos_confirmados, ${COLS_HUELLA},
      t.nombre AS tipo_doc, p.nombre, coalesce(p.apellido,'') AS apellido, trim(coalesce(m.nombre,'') || ' ' || coalesce(m.apellido,'')) AS medico
    ${JOINS} WHERE ${w} AND d.deleted_at IS NULL AND d.estado <> 'pendiente' LIMIT 1`, p);
  if (!d) return { resultado: 'invalido', clinica, doc: null };
  const real = codigoDoc(numDoc(d), d.ff), limpio = (x: string) => x.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const alterado = (!opaco && (limpio(codigo) !== limpio(real) || huellaCorta(d) !== huella)) || integro(d) === false;
  const resultado = alterado ? 'alterado' : d.estado === 'anulado' ? 'anulado' : d.rv ? 'revocado' : 'valido';
  if (alterado) return { resultado, clinica, doc: null };
  return { resultado, clinica, doc: { tipo: s(d.tipo_doc), codigo: real, paciente: mascaraNombre(`${s(d.nombre)} ${s(d.apellido)}`),
    medico: s(d.medico), representante: d.firmante_tipo === 'representante', fecha: (d.ff as string) ?? null, revocado: (d.rv as string) ?? null,
    estado: resultado === 'revocado' ? 'Revocado' : s(d.estado).replace(/^./, (x) => x.toUpperCase()), sha: s(d.hash_integridad).slice(0, 16) } };
}
