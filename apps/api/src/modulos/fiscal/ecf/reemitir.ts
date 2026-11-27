import { documentoFiscal } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import { err, exigir, s, type Quien } from '../../ventas/comun';
import { tomarNcf } from '../ncf';
import { ANECF_INSERT } from './anecf';
import { enviarPronto, prepararEcf } from './envio';

/**
 * «Corregir y reenviar» un e-CF rechazado por la DGII (investigación DGII, punto 2). Un e-NCF rechazado no se vuelve a usar:
 *   - el documento (factura o nota de crédito) sigue siendo el mismo, con su dinero, su asiento y sus cobros;
 *   - toma un e-NCF nuevo del mismo tipo, se corrigen los datos del cliente que hagan falta (RNC o cédula y nombre), y se arma,
 *     firma y envía otra vez;
 *   - el e-NCF rechazado queda en los anulados (608) y va a la DGII en un ANECF, salvo que la DGII haya dicho que la secuencia
 *     quedó utilizada (entonces solo se anota).
 */
export async function reemitirEcf(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para reenviar comprobantes.');
  const id = Number(i.id) || 0, rnc = s(i.rnc).trim().slice(0, 20), nombre = s(i.nombre).trim().slice(0, 200);
  if (rnc && !documentoFiscal(rnc).ok) throw err('El RNC o la cédula no es válido: revisa los dígitos.');
  const r = await tx(async (t) => {
    const d = await uno<{ tipo: string; numero: string; tipo_ncf: number | null; estado: string }>(`SELECT tipo, coalesce(numero, '') AS numero, ncf_tipo_id::int AS tipo_ncf, estado
      FROM ventas.documentos WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, t);
    if (!d || !d.tipo_ncf) throw err('Ese documento ya no existe.', 404, 'no_encontrado');
    if (d.estado === 'anulada') throw err('El documento está anulado: no se reenvía.');
    const e = await uno<{ id: number; encf: string; estado: string; usada: boolean | null; sec: number | null }>(`SELECT e.id::int AS id, e.encf, e.estado, e.secuencia_utilizada AS usada,
        (SELECT secuencia_id::int FROM ventas.documentos WHERE id = :id) AS sec FROM finanzas.ecf_envios e WHERE e.documento_id = :id FOR UPDATE NOWAIT`, { id }, t);
    if (!e || e.estado !== 'rechazado') throw err('Solo se corrige y reenvía un e-CF que la DGII rechazó.', 409, 'no_rechazado');
    // El e-NCF rechazado: a los anulados (608) y, si la secuencia no quedó utilizada, al ANECF
    await ej(`INSERT INTO finanzas.ncf_anulados (ncf_tipo_id, secuencia_id, desde_ncf, hasta_ncf, cantidad, motivo, fecha, factura_id, nota, creado_por, ${ANECF_INSERT.cols})
      VALUES (:tipo, :sec, :encf, :encf, 1, '04', (now() AT TIME ZONE 'America/Santo_Domingo')::date, :id, :nota, :u, ${ANECF_INSERT.vals})`,
    { tipo: d.tipo_ncf, sec: e.sec, encf: e.encf, id, u: q.uid, ncf_anecf: e.usada ? 'B' : e.encf,
      nota: `Rechazado por la DGII en ${d.numero}; reemplazado al reenviar${e.usada ? ' (secuencia utilizada: no va al ANECF)' : ''}` }, t);
    await ej(`DELETE FROM finanzas.ecf_envios WHERE id = :e`, { e: e.id }, t);
    if (rnc || nombre) await ej(`UPDATE ventas.documentos SET cliente_rnc = coalesce(nullif(:rnc, ''), cliente_rnc), cliente_nombre = coalesce(nullif(:nombre, ''), cliente_nombre)
      WHERE id = :id`, { id, rnc: rnc ? documentoFiscal(rnc).formato || rnc : '', nombre }, t);
    const ncf = await tomarNcf(t, d.tipo_ncf);
    if (!ncf) throw err('No hay e-NCF disponibles de ese tipo para reenviar: revisa Configuraciones › Finanzas › Comprobantes.', 409, 'sin_ncf');
    await ej(`UPDATE ventas.documentos SET ncf = :ncf, secuencia_id = :sec, codigo_seguridad = NULL, fecha_firma = NULL WHERE id = :id`, { id, ncf: ncf.ncf, sec: ncf.secuenciaId || null }, t);
    const f = await prepararEcf(t, id, q.uid).catch((x: Error) => { throw err(`No se pudo firmar el e-CF: ${x.message}`, 409, 'ecf'); });
    return { numero: d.numero, viejo: e.encf, nuevo: ncf.ncf, codigo: f.codigo, usada: !!e.usada };
  });
  enviarPronto(id);
  await registrarLog(q.uid, 'ecf_reemitir', 'ventas', `Reenvió ${r.numero}: el e-NCF ${r.viejo} (rechazado) pasó a ${r.nuevo}${r.usada ? '' : '; el rechazado va al ANECF'}`, p, { referencia: id });
  return { mensaje: `${r.numero} ahora tiene el e-NCF ${r.nuevo} y se está enviando a la DGII. El ${r.viejo} quedó anulado${r.usada ? '' : ' (va en un ANECF)'}.`, ncf: r.nuevo };
}
