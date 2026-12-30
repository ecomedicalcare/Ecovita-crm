import { avisarCobroCita, avisarCobroCitaAnulado, despacharLuego } from '../avisos/eventos';
import { dudaAntesDeCobrar, fichaAlCobrar } from './fichaCobro';
import { textoInv } from '../inventario/consumo';
import { sincronizarReclamo } from '../seguros/reclamos';
import { realizarCita } from './realizar';
import { exigirFacturaPrimero } from '../clinico/ordenes';
import { resumenError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, hoyRd, log, pagada, puede, type Quien } from './comun';
import { avisarEstado } from './avisos/disparos';
import { cancelarAsientoDeCita, destino, postearAsiento, type Posteo, quitarCobroCita } from './contab';
import { facturarCita, puedeFacturarCita, metodoDe } from '../ventas/desdeCita';
import { marcarFactura } from './porRevisar';
import { cfgBool } from '../acceso/config';
import { registrarPagoCita, turnoDe } from './pagosTurno';

/**
 * Cobros de la Agenda (cobrar al llegar, anular y corregir cobro de api-agenda.php, rondas 16 y 23 del CRM).
 * Cobrar: un solo UPDATE condicionado (dos personas a la vez → solo una cobra) y luego el asiento. Anular y corregir:
 * una transacción con la cita bloqueada; si algo falla no cambia nada.
 */
type In = Record<string, unknown>;
const rd = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** ag-5 R3: permiso propio «Corregir cobros»; el rol admin lo conserva como antes. */
export const puedeCorregir = (q: Quien) => q.claims.rol === 'admin' || puede(q, 'puede_corregir_cobros');

/** Métodos de pago, cajas y bancos activos (metodos_pago). */
export async function metodosPago() {
  const tipos = await sel<Record<string, unknown>>(`SELECT id, nombre, requiere_referencia, coalesce(restringe_cuenta, 'cualquiera') AS restringe FROM contabilidad.tipos_pago
      WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' AND nombre !~* '(seguro|\\mars\\M)' ORDER BY nombre`); // fin-9a / A3
  const cajas = await sel<Record<string, unknown>>(`SELECT id, nombre, saldo_actual FROM contabilidad.caja_chica WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' ORDER BY nombre`);
  const bancos = await sel<Record<string, unknown>>(`SELECT id, nombre_banco, numero_cuenta FROM contabilidad.bancos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' ORDER BY nombre_banco`);
  return {
    facturar: await cfgBool('agenda_factura_auto', true), // fin-4c2: «Emitir factura» marcado por defecto al cobrar
    tipos: tipos.map((t) => ({ id: Number(t.id), nombre: String(t.nombre), referencia: !!t.requiere_referencia, restringe: String(t.restringe) as 'cualquiera' | 'caja' | 'banco' })),
    cuentas: [
      ...cajas.map((x) => ({ tipo: 'caja' as const, id: Number(x.id), nombre: String(x.nombre), detalle: 'Caja chica' })),
      ...bancos.map((x) => ({ tipo: 'banco' as const, id: Number(x.id), nombre: String(x.nombre_banco), detalle: x.numero_cuenta ? `Cuenta ···${String(x.numero_cuenta).slice(-4)}` : 'Banco' })),
    ],
  };
}

/** Valida método + cuenta (Efectivo → caja, Transferencia/Tarjeta → banco, según restringe_cuenta). */
async function validarPago(i: In, c?: Cliente) {
  const metodo = Number(i.metodo_pago_id) || 0;
  const tipo = i.cuenta_destino_tipo === 'caja' || i.cuenta_destino_tipo === 'banco' ? i.cuenta_destino_tipo : null;
  const cuenta = Number(i.cuenta_destino_id) || 0;
  if (!metodo || !tipo || !cuenta) throw err('Elige el método de pago y la cuenta donde entra el dinero.');
  const tp = await uno<{ nombre: string; r: string }>(`SELECT nombre, coalesce(restringe_cuenta, 'cualquiera') AS r FROM contabilidad.tipos_pago WHERE id = :id AND deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado'`, { id: metodo }, c);
  if (!tp) throw err('Ese método de pago no existe.');
  // fin-9a / A3: un tipo de pago de seguro no es dinero de la caja: la cobertura va en la cita (Seguro) y se le reclama a la ARS
  if (/seguro|\bars\b/i.test(tp.nombre)) throw err('Lo que cubre la ARS no se cobra en caja: ponlo en la cita (Seguro) y se le reclama a la ARS.');
  if (tp.r !== 'cualquiera' && tp.r !== tipo) throw err(`«${tp.nombre}» solo puede entrar a ${tp.r === 'caja' ? 'una caja' : 'un banco'}.`);
  const tabla = tipo === 'caja' ? 'contabilidad.caja_chica' : 'contabilidad.bancos';
  if (!(await uno(`SELECT 1 FROM ${tabla} WHERE id = :id AND deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado'`, { id: cuenta }, c)))
    throw err(`Esa ${tipo === 'caja' ? 'caja' : 'cuenta de banco'} no existe.`);
  return { metodo, tipo, cuenta, nombre: tp.nombre, caja: tipo === 'caja' ? cuenta : null, banco: tipo === 'banco' ? cuenta : null };
}

/** El asiento en su propia transacción: si falla, el cobro queda hecho y se dice por qué (como el CRM). */
async function asientoAparte(id: number, uid: number): Promise<Posteo> {
  try { return await tx((c) => postearAsiento(c, id, uid)); }
  catch (e) { console.error('[agenda] asiento del cobro', resumenError(e)); return { generado: false, asiento_id: null, periodo_ajustado: false, motivo: 'Error al generar el asiento; el cobro quedó registrado sin asiento.', numero: null }; }
}

export async function cobrar(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_cambiar_estado'), 'No tienes permiso para cobrar citas.');
  const id = Number(i.id) || 0;
  if (!id) throw err('Cita no válida.');
  const v = await validarPago(i);
  // ag-2b: manda el cierre de Ventas: con la caja obligatoria se cobra con el turno abierto, y el efectivo entra a su caja física
  const turno = await turnoDe(q.uid);
  if (!turno && (await cfgBool('caja_obligatoria', true))) throw err('Abre tu turno de caja antes de cobrar (Ventas › Caja).', 409, 'sin_caja');
  if (turno?.caja && v.tipo === 'caja' && metodoDe(v.nombre) === 'efectivo') { v.caja = turno.caja; v.cuenta = turno.caja; }
  const completar = i.completar === true, facturar = i.facturar === true;
  if (facturar) await puedeFacturarCita(q); // fin-4c2: antes de cobrar, que la factura se pueda emitir
  else await exigirFacturaPrimero(id); // fin-13b / D2: sin «Emitir factura» no se cobra un servicio clínico
  // ag-1b: la cita sin ficha la crea al cobrar; antes se pregunta por un posible duplicado
  const duda = await dudaAntesDeCobrar(q, id, i);
  if (duda) return { ok: false as const, duplicado: duda, msg: 'Este paciente parece ya estar registrado.' };
  const antes = completar ? String((await uno<{ e: string }>('SELECT estado AS e FROM agenda.citas WHERE id = :id', { id }))?.e ?? '') : '';
  let ficha = null as Awaited<ReturnType<typeof fichaAlCobrar>>;
  const hecho = await tx(async (c) => {
    const r = await ej(`UPDATE agenda.citas SET metodo_pago_id = :m, cuenta_destino_tipo = :t, caja_destino_id = :cj, banco_destino_id = :bk,
          pagado_at = now(), pagado_por = :u, monto_pagado = costo_final, fecha_actualizacion = now()${completar ? `, estado = 'completada'` : ''}
        WHERE id = :id AND deleted_at IS NULL AND pagado_at IS NULL AND asiento_id IS NULL AND estado NOT IN ('cancelada', 'no_show')
          AND NOT (estado = 'completada' AND metodo_pago_id IS NOT NULL) AND costo_final > 0
          -- flu-2 / H4: la cita con factura vigente del POS (o hecha en Ventas) se cobra allá: aquí sería un segundo ingreso
          AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = agenda.citas.id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL AND d.origen <> 'cita')
        RETURNING estado`,
    { m: v.metodo, t: v.tipo, cj: v.caja, bk: v.banco, u: q.uid, id }, c);
    if (r) await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, 'cobrar', :e, :t, now())`,
      { c: id, u: q.uid, e: completar ? 'completada' : null, t: `Cobro · ${v.nombre}` }, c);
    if (r) await registrarPagoCita(c, id, q.uid, v); // ag-2b / H1: el cobro entra al turno de quien cobra
    if (r && !facturar) await avisarCobroCita(c, id, metodoDe(v.nombre), q.uid); // avisos al celular (con factura avisa Ventas)
    if (r) ficha = await fichaAlCobrar(c, q, id, i); // ag-1b (Carlos): la ficha nace al cobrar
    if (r && completar) await sincronizarReclamo(c, id, q.uid); // fin-9a
    return r;
  });
  if (!hecho) {
    const c = await uno<Record<string, unknown>>('SELECT * FROM agenda.citas WHERE id = :id AND deleted_at IS NULL', { id });
    if (!c) throw err('Cita no encontrada.', 404, 'no_encontrado');
    if (pagada(c)) throw err('Esta cita ya estaba cobrada.', 409, 'cobrada');
    const fv = await uno<{ numero: string }>(`SELECT coalesce(numero, 'borrador') AS numero FROM ventas.documentos WHERE cita_id = :id AND tipo = 'factura' AND estado <> 'anulada' AND deleted_at IS NULL AND origen <> 'cita' LIMIT 1`, { id });
    if (fv) throw err(`Esta cita tiene la factura ${fv.numero} en Ventas: cóbrala allá (si no, el dinero entraría dos veces).`, 409, 'factura_ventas');
    if (['cancelada', 'no_show'].includes(String(c.estado))) throw err(`No se puede cobrar una cita ${c.estado === 'no_show' ? 'marcada «no se presentó»' : 'cancelada'}.`, 409, 'estado');
    throw err('Esta cita no tiene costo. Edítala y elige los estudios antes de cobrar.', 409, 'sin_costo');
  }
  despacharLuego();
  const res = await asientoAparte(id, q.uid);
  if (completar) await avisarEstado(id, 'completada', antes);
  // ag-4 / H2: «Cobrar y completar» hace lo mismo que completar: insumos, PACS y evaluación
  const real = completar && antes !== 'completada' ? await realizarCita(id, Number((await uno<{ p: number | null }>('SELECT paciente_id::int AS p FROM agenda.citas WHERE id = :id', { id }))?.p) || null, q.uid, p) : null;
  const inv = real?.inv ?? null;
  const monto = Number((await uno<{ m: number }>('SELECT costo_final AS m FROM agenda.citas WHERE id = :id', { id }))?.m ?? 0);
  await log(q, 'cobrar_cita', `Cita #${id} cobrada: ${rd(monto)} · ${v.nombre} · ${v.tipo} #${v.cuenta}${res.generado ? ` · asiento ${res.numero ?? `#${String(res.asiento_id)}`}` : ' · sin asiento'}`, p, id);
  // fin-4c2: la factura con su NCF y el cobro en la caja; si algo falla, el cobro de la cita queda y se dice por qué
  let factura: Awaited<ReturnType<typeof facturarCita>> | null = null, facturaError = '';
  if (facturar) try { factura = await facturarCita(q, id, v.nombre, p, { vendedor_id: i.vendedor_id, sucursal_id: i.sucursal_id }); } catch (e) { facturaError = (e as Error).message || 'No se pudo emitir la factura.'; }
  if (facturar) await marcarFactura(id, facturaError || null); // flu-1 / H4: queda «Por revisar» en la Agenda si falló
  const fx = ficha ? (ficha.creada ? ` · ficha ${ficha.codigo} creada` : ' · vinculada a su ficha') : '';
  return { ok: true as const, paciente_id: ficha?.pid ?? null, msg: `Cobro registrado: ${rd(monto)} · ${v.nombre}${completar ? ' · cita completada' : ''}${fx}${factura ? ` · factura ${factura.numero} (NCF ${factura.ncf})` : ''}.${textoInv(inv)}`,
    monto, asiento: res, inventario: inv, factura, factura_error: facturaError };
}

export async function anularCobro(q: Quien, i: In, p: Peticion) {
  // flu-2 / H14 (Carlos): devolver dinero pide el mismo permiso que en Ventas («Anular facturas»)
  exigir(puede(q, 'puede_anular_facturas'), 'No tienes permiso para anular cobros (pide «Anular facturas»).');
  const id = Number(i.id) || 0;
  const motivo = String(i.motivo ?? '').trim().slice(0, 150);
  if (!id) throw err('Cita no válida.');
  if (motivo.length < 4) throw err('Escribe el motivo (por ejemplo: «se cobró con el método equivocado»).');
  const c = await tx(async (cl) => {
    const cita = await uno<Record<string, unknown>>('SELECT * FROM agenda.citas WHERE id = :id AND deleted_at IS NULL FOR UPDATE', { id }, cl);
    if (!cita) throw err('Cita no encontrada.', 404, 'no_encontrado');
    if (!pagada(cita)) throw err('Esta cita no tiene un cobro que anular.', 409, 'sin_cobro');
    // flu-1 / H2: con factura vigente se anula en Ventas (que anula también aquí): así la factura nunca queda «pagada» sin cobro
    const fac = await uno<{ numero: string }>(`SELECT coalesce(numero, 'borrador') AS numero FROM ventas.documentos WHERE cita_id = :id AND tipo = 'factura' AND estado <> 'anulada'
      AND deleted_at IS NULL`, { id }, cl);
    if (fac) throw err(`Esta cita tiene la factura ${fac.numero}: anula su cobro en Ventas y se anula también aquí.`, 409, 'con_factura');
    await quitarCobroCita(cl, cita, `cobro anulado: ${motivo}`, q.uid);
    await avisarCobroCitaAnulado(cl, id, Number(cita.monto_pagado ?? cita.costo_final ?? 0), q.uid);
    return cita;
  });
  despacharLuego();
  const monto = Number(c.monto_pagado ?? c.costo_final ?? 0);
  await log(q, 'anular_cobro_cita', `Cita #${id}: cobro anulado (${rd(monto)}) — ${motivo}`, p, id);
  const d = destino(c);
  return { ok: true as const, msg: `Cobro anulado${c.asiento_id ? `: el asiento quedó cancelado y el dinero salió de la ${d?.tipo === 'caja' ? 'caja' : 'cuenta de banco'}` : ''}.` };
}

/** Corregir método, cuenta y fecha de un cobro (solo administradores). Con la misma cuenta, el asiento no cambia. */
export async function corregirCobro(q: Quien, i: In, p: Peticion) {
  exigir(puedeCorregir(q), 'No tienes permiso para corregir cobros.');
  const id = Number(i.id) || 0;
  const motivo = String(i.motivo ?? '').trim().slice(0, 150);
  const fecha = String(i.fecha ?? '').trim();
  const hora = String(i.hora ?? '').trim();
  if (!id) throw err('Cita no válida.');
  if (motivo.length < 4) throw err('Escribe el motivo de la corrección (mínimo 4 caracteres).');
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw err('La fecha del cobro no es válida.');
  if (fecha && fecha > hoyRd()) throw err('La fecha del cobro no puede ser futura.');
  if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw err('La hora del cobro no es válida.');
  const v = await validarPago(i);
  const r = await tx(async (cl) => {
    const c = await uno<Record<string, unknown>>(`SELECT *, to_char(coalesce(pagado_at, fecha), 'YYYY-MM-DD HH24:MI:SS') AS base_fh,
        to_char(pagado_at, 'YYYY-MM-DD HH24:MI:SS') AS pagado_txt FROM agenda.citas WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, cl);
    if (!c) throw err('Cita no encontrada.', 404, 'no_encontrado');
    if (!pagada(c) || !c.metodo_pago_id) throw err('Esta cita no tiene un cobro que corregir.', 409, 'sin_cobro');
    const antes = String(c.base_fh);
    const fN = fecha || antes.slice(0, 10);
    const hN = !hora || hora === antes.slice(11, 16) ? antes.slice(11, 19) : `${hora}:00`;
    const pagadoN = fN === antes.slice(0, 10) && hN === antes.slice(11, 19) ? (c.pagado_txt as string | null) : `${fN} ${hN}`;
    const d0 = destino(c);
    const cambiaCuenta = d0?.tipo !== v.tipo || d0?.id !== v.cuenta;
    const cambiaMetodo = Number(c.metodo_pago_id) !== v.metodo;
    const cambiaFecha = pagadoN !== (c.pagado_txt ?? null);
    if (!cambiaCuenta && !cambiaMetodo && !cambiaFecha) return { sin: true as const };
    const aAntes = c.asiento_id ? await uno<Record<string, unknown>>(`SELECT id, numero, to_char(fecha, 'YYYY-MM-DD') AS f, total_debe FROM contabilidad.asientos
        WHERE id = :a AND estado = 'confirmado' AND deleted_at IS NULL FOR UPDATE`, { a: c.asiento_id }, cl) : null;
    const monto = aAntes ? Number(aAntes.total_debe) : Number(c.monto_pagado ?? c.costo_final ?? 0);
    const rehacer = cambiaCuenta || !aAntes;
    if (rehacer && aAntes) await cancelarAsientoDeCita(cl, c, `cobro corregido: ${motivo}`, q.uid, String(aAntes.f));
    await ej(`UPDATE agenda.citas SET metodo_pago_id = :m, cuenta_destino_tipo = :t, caja_destino_id = :cj, banco_destino_id = :bk, pagado_at = :pa::timestamp,
        asiento_id = :a, fecha_actualizacion = now() WHERE id = :id`, { m: v.metodo, t: v.tipo, cj: v.caja, bk: v.banco, pa: pagadoN, a: rehacer ? null : c.asiento_id, id }, cl);
    // ag-2b: el registro del cobro en el turno sigue al método corregido (si no, el turno contaría efectivo que fue tarjeta)
    await ej(`UPDATE agenda.cita_pagos SET metodo_pago_id = :m, metodo = :met, cuenta_destino_tipo = :t, caja_destino_id = :cj, banco_destino_id = :bk
      WHERE cita_id = :id AND anulado_en IS NULL AND deleted_at IS NULL`, { m: v.metodo, met: metodoDe(v.nombre), t: v.tipo, cj: v.caja, bk: v.banco, id }, cl);
    let res: Posteo | null = null;
    if (rehacer) {
      res = await postearAsiento(cl, id, q.uid, { nota: aAntes ? `Corrige ${String(aAntes.numero)} (${motivo})` : `Cobro corregido (${motivo})`, monto: monto > 0 ? monto : undefined });
      // No se deja un cobro sin asiento cuando antes lo tenía: se deshace todo
      if (!res.generado && aAntes) throw err(`No se corrigió el cobro: ${res.motivo ?? 'no se pudo crear el asiento nuevo'}.`, 409, 'asiento');
      if (res.generado && aAntes) await ej(`UPDATE contabilidad.asientos SET descripcion = coalesce(descripcion, '') || :n WHERE id = :a`,
        { n: ` [CORREGIDO por ${res.numero ?? `#${String(res.asiento_id)}`}]`, a: aAntes.id }, cl);
    }
    // flu-1 / H18: el cobro de su factura en Ventas lleva el mismo método (si no, el turno de Ventas no cuadra)
    if (cambiaMetodo) await ej(`UPDATE ventas.cobros x SET metodo = :met FROM ventas.documentos d WHERE x.documento_id = d.id AND d.cita_id = :id AND d.tipo = 'factura'
      AND d.estado <> 'anulada' AND d.deleted_at IS NULL AND x.anulado_en IS NULL`, { met: metodoDe(v.nombre), id }, cl);
    await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, comentario, fecha_cambio) VALUES (:c, :u, 'corregir_cobro', :t, now())`,
      { c: id, u: q.uid, t: `${v.nombre} · ${v.tipo} · ${pagadoN ?? 'misma fecha'} — ${motivo}` }, cl);
    return { sin: false as const, rehacer, res, aAntes, pagadoN };
  });
  if (r.sin) return { ok: true as const, msg: 'No cambiaste nada: el cobro sigue igual.' };
  await log(q, 'corregir_cobro_cita', `Cita #${id}: cobro corregido → ${v.nombre} · ${v.tipo} #${v.cuenta} · ${r.pagadoN ?? ''} — ${motivo}`, p, id);
  let msg = `Cobro corregido: ${v.nombre}`;
  if (r.rehacer && r.res?.generado) msg += ` · asiento nuevo ${r.res.numero ?? ''}${r.aAntes ? ` (se canceló ${String(r.aAntes.numero)})` : ''}`;
  else if (!r.rehacer && r.aAntes) msg += ` · el asiento ${String(r.aAntes.numero)} sigue igual (misma cuenta)`;
  return { ok: true as const, msg, asiento: r.res };
}
