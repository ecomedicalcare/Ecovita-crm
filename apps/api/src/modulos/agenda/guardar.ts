import { avisarDescuento, despacharLuego } from '../avisos/eventos';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { avisarCambio } from './avisos/cambio';
import { avisarCreacion } from './avisos/disparos';
import { duraciones, err, esFecha, exigir, facturaVigente, hayDescEstudio, log, pagada, puede, type Quien } from './comun';
import { autorInv, consumirCita, devolverCita } from '../inventario/consumo';
import { candadoDia, conflicto, revisarHorario } from './disponibilidad';
import { recordarSeguro } from '../seguros/ars';
import { sincronizarReclamo } from '../seguros/reclamos';
import { crearSerie, reglaDe } from './serie';
import { exigeAutorizacion } from '../seguros/tarifas';
import { exigirDopplerDelMapeo } from './mapeo';
import { citaSchema } from '@ecovita/shared';

/**
 * Crear y editar citas (apiCrearCita · apiEditarCita): paciente (vinculado o por documento), varios estudios con su
 * médico y costo, descuento, datos del paciente, choque de horario (con «agendar de todos modos») y lista de espera.
 * Correcciones: el correo ya no es obligatorio (una cita de mostrador no siempre lo tiene); el teléfono sí.
 */
type In = Record<string, unknown>;
const t = (v: unknown, max = 255) => { const s = typeof v === 'string' ? v.replace(/\0/g, '').trim() : v == null ? '' : String(v).trim(); return [...s].slice(0, max).join(''); };
const nul = (s: string) => (s === '' ? null : s);
const dinero = (v: unknown) => Math.max(0, Math.round(Number(v || 0) * 100) / 100);

/** Cédula dominicana (11 dígitos con verificador) → 000-0000000-0; pasaporte → mayúsculas. */
function documento(raw: string) {
  const c = raw.replace(/[\s.-]/g, '');
  if (/^\d{11}$/.test(c)) return { tipo: 'cedula', valor: `${c.slice(0, 3)}-${c.slice(3, 10)}-${c.slice(10)}`, clave: c };
  if (/^[A-Za-z0-9]{5,20}$/.test(c)) return { tipo: 'pasaporte', valor: c.toUpperCase(), clave: c.toUpperCase() };
  return { tipo: '', valor: raw, clave: '' };
}
const costoFinal = (orig: number, tipo: string, v: number) =>
  Math.round((tipo === 'porcentaje' ? orig * (1 - Math.min(100, v) / 100) : tipo === 'monto' ? Math.max(0, orig - v) : orig) * 100) / 100;

async function estudiosDe(i: In, c: Cliente) {
  // cada estudio puede llevar su propio descuento: `costo` = neto, `costo_bruto` = precio antes del descuento
  const filas = (Array.isArray(i.estudios) ? (i.estudios as In[]) : []).map((f) => {
    // FRM-008: un monto negativo se rechaza con su motivo (antes pasaba a 0 sin avisar)
    if ([f.costo, f.cobertura, f.descuento_valor].some((x) => Number(x) < 0)) throw err(`El precio, la cobertura y el descuento de «${t(f.estudio)}» no pueden ser negativos.`);
    const bruto = dinero(f.costo), tipo = ['porcentaje', 'monto'].includes(String(f.descuento_tipo)) ? String(f.descuento_tipo) : null, valor = tipo ? dinero(f.descuento_valor) : 0;
    if (tipo === 'porcentaje' && valor > 100) throw err(`El descuento de «${t(f.estudio)}» no puede pasar de 100 %.`);
    const costo = tipo && valor ? costoFinal(bruto, tipo, valor) : bruto;
    // fin-9a: lo que cubre la ARS de este estudio (nunca más que su precio)
    const cobertura = Math.min(costo, dinero(f.cobertura));
    return { estudio: t(f.estudio), item_id: Number(f.item_id) || null, costo, medico_id: Number(f.medico_id) || null, cobertura,
      costo_bruto: tipo && valor ? bruto : null, descuento_tipo: tipo && valor ? tipo : null, descuento_valor: tipo && valor ? valor : null };
  }).filter((f) => f.estudio);
  if (!filas.length) throw err('Agrega al menos un estudio.');
  const pares = await exigirDopplerDelMapeo(filas, c); // map-6: el mapeo va con su Doppler
  const d = await duraciones();
  const its = await sel<{ id: number; d: number; r: number | null; p: number | null }>('SELECT id, duracion_minutos AS d, recurso_id::int AS r, precio::float8 AS p FROM finanzas.items WHERE id IN (:ids)', { ids: filas.map((f) => f.item_id ?? 0) }, c);
  const durs = new Map(its.map((x) => [Number(x.id), Number(x.d) || d.duracion])), recs = new Map(its.map((x) => [Number(x.id), x.r ? Number(x.r) : null]));
  // ag-1c parte 2: cada estudio usa la sala o el equipo de su ítem (Carlos: se define en el ítem)
  const conDur = filas.map((f) => ({ ...f, duracion_minutos: (f.item_id && durs.get(f.item_id)) || d.duracion, recurso_id: (f.item_id && recs.get(f.item_id)) || null }));
  // map-6b: el mapeo se hace en la misma sesión que su Doppler: su tiempo se suma al del Doppler y no cuenta aparte
  for (const x of pares) { conDur[x.doppler]!.duracion_minutos += conDur[x.mapeo]!.duracion_minutos; conDur[x.mapeo]!.duracion_minutos = 0; }
  const total = Math.max(...conDur.map((f) => f.duracion_minutos)) + d.extra * (conDur.filter((f) => f.duracion_minutos > 0).length - 1);
  // SEG-AG-004 (auditoría 29-dic-2026): un precio distinto al del catálogo queda escrito en el historial de la cita
  const precios = new Map(its.map((x) => [Number(x.id), x.p == null ? null : Number(x.p)]));
  const cambios = filas.flatMap((f) => { const cat = f.item_id ? precios.get(f.item_id) : null; const usado = f.costo_bruto ?? f.costo;
    return cat != null && Math.abs(cat - usado) > 0.004 ? [`${f.estudio}: catálogo ${cat.toFixed(2)}, cobrado ${usado.toFixed(2)}`] : []; });
  return { cambios, filas: conDur, total, resumen: conDur[0]!.estudio + (conDur.length > 1 ? ` +${conDur.length - 1} más` : ''), subtotal: conDur.reduce((a, f) => a + f.costo, 0) };
}

/** `canal`: por dónde entró la cita (Quién agenda); Eco pasa 'eco'. La pantalla solo puede decir 'conversaciones'. */
export async function guardarCita(q: Quien, i: In, p: Peticion, canal?: 'eco') {
  const id = Number(i.id) || 0;
  exigir(puede(q, id ? 'puede_editar_citas' : 'puede_crear_citas'), id ? 'No tienes permiso para editar citas.' : 'No tienes permiso para crear citas.');
  const nom = t(i.nombre, 100), ape = t(i.apellido, 150);
  const nombre = `${nom} ${ape}`.trim();
  const telefono = t(i.telefono, 20), email = t(i.email, 160), fecha = t(i.fecha, 10), hora = t(i.hora, 5) || '00:00';
  // Misma regla que la pantalla (citaSchema de shared, FRM-001/002/003): nombre, teléfono, correo, cédula y estudios
  const est = Array.isArray(i.estudios) ? (i.estudios as In[]).map((e) => ({ estudio: t(e?.estudio) })) : [];
  const r0 = citaSchema.safeParse({ nombre: nom, apellido: ape, telefono, email, cedula_pasaporte: t(i.cedula_pasaporte, 20), fecha, hora, estudios: est });
  const errores: string[] = r0.success ? [] : [...new Set(r0.error.issues.map((x) => x.message))];
  if (!esFecha(fecha)) errores.push('Elige la fecha de la cita.');
  const dTipo = ['porcentaje', 'monto'].includes(String(i.descuento_tipo)) ? String(i.descuento_tipo) : 'ninguno';
  const dValor = dTipo === 'ninguno' ? 0 : dinero(i.descuento_valor);
  if (dTipo === 'porcentaje' && dValor > 100) errores.push('El descuento en porcentaje no puede pasar de 100 %.');
  const fn = t(i.fecha_nacimiento, 10);
  if (fn && (!esFecha(fn) || fn > fecha)) errores.push('La fecha de nacimiento no es válida.');
  if (errores.length) throw err([...new Set(errores)].join(' '), 422, 'validacion');
  const doc = documento(t(i.cedula_pasaporte, 20));
  const medico = Number(i.medico_id) || null;
  const inicio = `${fecha} ${hora}:00`;

  // ag-1a / A5: agendar en un horario ocupado, fuera de horario o en feriado (sobrecupo) pide su permiso
  if (i.forzar) exigir(puede(q, 'puede_agendar_sobrecupo'), 'No tienes permiso para agendar un sobrecupo (pide «Agendar sobrecupo»).');
  const regla = id ? null : reglaDe(i.repetir); // ag-1d: citas repetidas (se valida antes de guardar)
  const uuid = !id && /^[0-9a-f-]{36}$/i.test(String(i.uuid ?? '')) ? String(i.uuid) : null;
  const r = await tx(async (c) => {
    await candadoDia(c, inicio); // ag-1a / A1: dos citas del mismo día se guardan de una en una
    // ag-1a / A1: la misma petición dos veces (doble clic, la red que reintenta) devuelve la cita ya creada
    const ya = uuid ? await uno<{ id: number }>('SELECT id::int AS id FROM agenda.citas WHERE uuid_cliente = :u', { u: uuid }, c) : null;
    if (ya) return { id: ya.id, pid: null, auto: false, repetida: true };
    const prev = id ? await uno<Record<string, unknown>>(`SELECT *, to_char(fecha, 'YYYY-MM-DD HH24:MI:SS') AS fecha_txt FROM agenda.citas WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c) : null;
    if (id && !prev) throw err('La cita ya no existe.', 404, 'no_encontrado');
    const est = await estudiosDe(i, c);
    // fin-9a: `costo_final` es lo que paga el PACIENTE (el precio con descuento menos lo que cubre la ARS)
    const cobertura = Math.round(est.filas.reduce((a, f) => a + f.cobertura, 0) * 100) / 100, ars = cobertura > 0 ? Number(i.ars_id) || null : null;
    if (cobertura > 0 && !ars) throw err('Elige la ARS que cubre el estudio.', 422, 'validacion');
    if (ars && !(await uno('SELECT 1 AS x FROM finanzas.ars WHERE id = :a AND activa AND deleted_at IS NULL', { a: ars }, c))) throw err('Esa ARS no existe o está inactiva.');
    // fin-9b: un estudio cuya tarifa pide autorización no se agenda con cobertura sin el número de autorización
    const pide = ars && !t(i.ars_autorizacion, 40) ? await exigeAutorizacion(ars, est.filas.filter((f) => f.cobertura > 0).map((f) => f.item_id ?? 0), t(i.ars_plan, 60), c) : [];
    if (pide.length) throw err(`La ARS pide autorización para ${pide.join(', ')}: escribe el número de autorización.`, 422, 'validacion');
    const conDescuento = costoFinal(est.subtotal, dTipo, dValor);
    if (cobertura > conDescuento + 0.005) throw err('Lo que cubre la ARS no puede pasar del costo de la cita.', 422, 'validacion');
    const final = Math.round((conDescuento - cobertura) * 100) / 100;
    if (prev && pagada(prev) && Math.abs(Number(prev.costo_final ?? 0) - final) > 0.009)
      throw err(`Esta cita ya está cobrada (RD$ ${Number(prev.costo_final).toFixed(2)}). Para cambiar estudios o descuento, primero anula el cobro.`, 409, 'cobrada');
    const manual = Number(i.duracion_manual) >= 5 && Number(i.duracion_manual) <= 480 && Number(i.duracion_manual) !== est.total ? Number(i.duracion_manual) : null;
    const meds = [medico, ...est.filas.map((f) => f.medico_id ?? medico)]; // ag-1a / A2: también el médico de cada estudio
    const choque = await conflicto(inicio, manual ?? est.total, meds, id || null, c, est.filas.map((f) => f.recurso_id ?? 0));
    if (choque && !i.forzar) return { choque };
    const fuera = i.forzar ? null : await revisarHorario(inicio, manual ?? est.total, meds); // ag-1a / A4
    if (fuera) return { fuera };
    // Paciente: el elegido; al crear, el que tenga ese documento
    let pid = Number(i.paciente_id) || null;
    let auto = false;
    if (!pid && !id && doc.clave) {
      const x = await uno<{ id: number }>(`SELECT id FROM clinico.pacientes WHERE deleted_at IS NULL AND (upper(replace(replace(cedula,'-',''),' ','')) = :k OR upper(replace(pasaporte,' ','')) = :k)
          ORDER BY activo DESC, id LIMIT 1`, { k: doc.clave }, c);
      if (x) (pid = Number(x.id), (auto = true));
    }
    // ag-2e (decisión 5): quién aplicó el descuento; si el descuento no cambió, se queda quien lo puso
    const conDesc = (dTipo !== 'ninguno' && dValor > 0) || est.filas.some((f) => Number(f.descuento_valor) > 0);
    const igual = prev && prev.descuento_tipo === dTipo && Number(prev.descuento_valor ?? 0) === dValor && Math.abs(Number(prev.costo_final ?? 0) - final) < 0.01;
    // Carlos, 29-dic-2026 (tarjeta): cambiar el precio del catálogo o dar descuento pide «Cambiar precios y descuentos».
    // Editar otra cosa de una cita que ya traía su precio o descuento no lo pide.
    if (!puede(q, 'puede_cambiar_precios') && !(prev && igual) && (est.cambios.length || conDesc))
      throw err('No tienes permiso para cambiar el precio ni dar descuento (pide «Cambiar precios y descuentos»).', 403, 'permiso');
    const v = {
      descuento_por: conDesc ? (igual && prev.descuento_por ? Number(prev.descuento_por) : q.uid) : null,
      nombre, paciente_nombre: nom, paciente_apellido: ape, email: nul(email), telefono, fecha: inicio, notas: nul(t(i.notas, 1000)), estudio: est.resumen,
      item_id: est.filas[0]!.item_id, costo_original: est.subtotal, descuento_tipo: dTipo, descuento_valor: dValor, descuento_motivo: nul(t(i.descuento_motivo, 150)),
      costo_final: final, cedula_pasaporte: nul(doc.valor), medico_id: medico, direccion: nul(t(i.direccion, 255)), paciente_id: pid,
      fecha_nacimiento: nul(fn), sexo: ['M', 'F', 'Otro'].includes(String(i.sexo)) ? String(i.sexo) : null, nacionalidad: nul(t(i.nacionalidad, 60)),
      duracion_manual: manual, urgente: !!i.urgente,
      ars_id: ars, ars_afiliado: ars ? nul(t(i.ars_afiliado, 40)) : null, ars_autorizacion: ars ? nul(t(i.ars_autorizacion, 40)) : null, ars_plan: ars ? nul(t(i.ars_plan, 60)) : null, cobertura,
    };
    const cols = Object.keys(v);
    let cid = id;
    if (id) await ej(`UPDATE agenda.citas SET ${cols.map((k) => `${k} = :${k}`).join(', ')}, fecha_actualizacion = now() WHERE id = :id`, { ...v, id }, c);
    else cid = Number((await uno<{ id: number }>(`INSERT INTO agenda.citas (${cols.join(', ')}, estado, origen, ip_address, fecha_registro, canal, creado_por)
        VALUES (${cols.map((k) => `:${k}`).join(', ')}, :estado, 'admin', :ip, now(), :canal, :uid) RETURNING id`, { ...v, estado: i.confirmar ? 'confirmada' : 'pendiente', ip: p.ip, canal: canal ?? (i.canal === 'conversaciones' ? 'conversaciones' : 'admin'), uid: q.uid || null }, c))!.id);
    if (!id && uuid) await ej('UPDATE agenda.citas SET uuid_cliente = :u WHERE id = :c', { u: uuid, c: cid }, c);
    // Estudios: se reemplazan (las líneas viejas quedan como borradas, no se pierden)
    await ej(`UPDATE agenda.cita_estudios SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Cita editada' WHERE cita_id = :c AND deleted_at IS NULL`, { c: cid, u: q.uid }, c);
    const d16 = await hayDescEstudio();
    for (const [k, f] of est.filas.entries())
      await ej(`INSERT INTO agenda.cita_estudios (cita_id, item_id, estudio, costo, cobertura, medico_id, recurso_id, duracion_minutos, orden, creado_en${d16 ? ', costo_bruto, descuento_tipo, descuento_valor' : ''})
          VALUES (:c, :item_id, :estudio, :costo, :cobertura, :m, :recurso_id, :duracion_minutos, :o, now()${d16 ? ', :costo_bruto, :descuento_tipo, :descuento_valor' : ''})`,
        { ...f, c: cid, m: f.medico_id ?? medico, o: k }, c);
    // Datos del paciente que le falten a su ficha (nacimiento, sexo, nacionalidad), como agDemoSincronizarPaciente
    if (pid) await ej(`UPDATE clinico.pacientes SET fecha_nacimiento = coalesce(fecha_nacimiento, :fn::date), sexo = coalesce(nullif(sexo,''), :sx),
        nacionalidad = coalesce(nullif(nacionalidad,''), :na) WHERE id = :p`, { fn: v.fecha_nacimiento, sx: v.sexo, na: v.nacionalidad, p: pid }, c);
    // fin-9a: el paciente queda con ese seguro, y si la cita ya está completada su reclamo a la ARS se pone al día
    if (pid && ars && v.ars_afiliado) await recordarSeguro(c, pid, ars, v.ars_afiliado, q.uid, v.ars_plan);
    await sincronizarReclamo(c, cid, q.uid);
    if (!igual && (conDesc || est.cambios.length)) await avisarDescuento(c, cid, q.uid, est.subtotal, final, est.cambios); // av-3
    if (!id && i.lista_espera)
      await ej(`INSERT INTO agenda.lista_espera (cita_id, paciente_id, nombre, telefono, email, estudio, medico_id, preferencia, estado, creado_por, creado_en)
          VALUES (:c, :p, :n, :t, :e, :es, :m, 'cualquiera', 'esperando', :u, now())`, { c: cid, p: pid, n: nombre, t: telefono, e: v.email, es: est.resumen, m: medico, u: q.uid }, c);
    await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_anterior, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, :a, :e1, :e2, :t, now())`,
      { c: cid, u: q.uid, a: id ? 'editar' : 'crear', e1: (prev?.estado as string) ?? null, e2: id ? null : (i.confirmar ? 'confirmada' : 'pendiente'), t: `${inicio.slice(0, 16)} · ${est.resumen}${est.cambios.length ? ` · Precio cambiado: ${est.cambios.join('; ')}` : ''}`.slice(0, 1000) }, c);
    return { id: cid, pid, auto, antes: prev ? String(prev.fecha_txt) : null };
  });
  if ('choque' in r && r.choque) return { ok: false as const, conflicto: true, choque: r.choque, msg: r.choque.recurso ? `${r.choque.recurso} ya está ocupado a esa hora (${r.choque.nombre}, ${r.choque.fecha.slice(11)}).` : `Ya hay una cita en ese horario (${r.choque.nombre}, ${r.choque.fecha.slice(11)}).` };
  if ('fuera' in r && r.fuera) return { ok: false as const, conflicto: true, fuera: true, msg: `${r.fuera}.` };
  if ('repetida' in r && r.repetida) return { ok: true as const, id: r.id, msg: 'La cita ya estaba agendada.' };
  const x = r as { id: number; pid: number | null; auto: boolean; antes: string | null };
  despacharLuego();
  await log(q, id ? 'editar_cita' : 'crear_cita', `Cita #${x.id} ${id ? 'editada' : 'creada'} para ${nombre} · ${inicio}`, p, x.id);
  // Confirmación al paciente (solo al crear y si se pidió): correo / WhatsApp marcados en el formulario, SMS según Configuración
  // doc-5b: al editar, si cambió el día o la hora y se marcó «Avisar al paciente», el aviso Cambio de cita
  const av = !id ? await avisarCreacion(x.id, { email: i.enviar_email === true, whatsapp: i.enviar_whatsapp === true })
    : i.avisar_cambio === true && x.antes ? await avisarCambio(x.id, x.antes) : { hechos: [], fallos: [] };
  const serie = regla ? await crearSerie(q, x.id, regla, p) : null;
  return { ok: true as const, id: x.id, paciente_id: x.pid, auto_vinculado: x.auto, serie,
    msg: id ? `Cita actualizada.${avisos(av)}` : `Cita creada para ${nombre}${x.auto ? ' · vinculada a su ficha de paciente' : ''}.${av.hechos.length ? ` Confirmación enviada por ${av.hechos.join(', ')}.` : ''}${av.fallos.length ? ` No se pudo avisar por ${av.fallos.join(', ')}.` : ''}${serie ? ` Se repite ${serie.creadas} ${serie.creadas === 1 ? 'vez' : 'veces'} más${serie.omitidas.length ? ` (${serie.omitidas.length === 1 ? '1 fecha no se agendó' : `${serie.omitidas.length} fechas no se agendaron`}: ocupada o fuera de horario)` : ''}.` : ''}` };
}

/** El resultado de los avisos en una frase («Aviso enviado por correo…»). */
const avisos = (av: { hechos: string[]; fallos: string[] }) =>
  `${av.hechos.length ? ` Aviso enviado por ${av.hechos.join(', ')}.` : ''}${av.fallos.length ? ` No se pudo avisar por ${av.fallos.join(', ')}.` : ''}`;

/** Mover (reagendar) una cita, opcionalmente a otro médico (Por médico): sus estudios sin médico propio lo siguen. */
export async function moverCita(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_editar_citas') || puede(q, 'puede_modificar_hora'), 'No tienes permiso para mover citas.');
  const id = Number(i.id) || 0;
  const fecha = t(i.fecha, 19);
  if (!id || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(fecha)) throw err('Datos inválidos.');
  const inicio = fecha.length === 16 ? `${fecha}:00` : fecha;
  if (i.forzar) exigir(puede(q, 'puede_agendar_sobrecupo'), 'No tienes permiso para agendar un sobrecupo (pide «Agendar sobrecupo»).'); // ag-1a / A5
  const r = await tx(async (c) => {
    await candadoDia(c, inicio); // ag-1a / A1
    const x = await uno<Record<string, unknown>>(`SELECT c.id, c.nombre, c.estado, c.medico_id, ${'c.fecha'} AS f, to_char(c.fecha, 'YYYY-MM-DD HH24:MI:SS') AS antes FROM agenda.citas c WHERE c.id = :id AND c.deleted_at IS NULL FOR UPDATE`, { id }, c);
    if (!x) throw err('Cita no encontrada.', 404, 'no_encontrado');
    if (!['pendiente', 'confirmada'].includes(String(x.estado))) throw err(`La cita ya está ${String(x.estado).replace('_', ' ')}: no se puede mover.`, 409, 'estado');
    let med = i.medico_id != null && i.medico_id !== '' ? Number(i.medico_id) : null;
    if (med === Number(x.medico_id)) med = null;
    if (med && !(await uno('SELECT 1 FROM clinico.medicos WHERE id = :m AND activo AND deleted_at IS NULL', { m: med }, c))) throw err('Ese médico no existe o está inactivo.');
    const d = await duraciones();
    // Estirar el bloque en la rejilla manda la duración nueva (5 a 480 min): queda como duración manual
    const durNueva = i.duracion != null && i.duracion !== '' ? Math.round(Number(i.duracion)) : null;
    if (durNueva != null && !(durNueva >= 5 && durNueva <= 480)) throw err('La duración debe estar entre 5 y 480 minutos.');
    const dur = durNueva ?? Number((await uno<{ d: number }>(`SELECT coalesce(nullif(duracion_manual,0), (SELECT max(e.duracion_minutos) + :extra * (count(*) - 1) FROM agenda.cita_estudios e
        WHERE e.cita_id = c.id AND e.deleted_at IS NULL AND e.duracion_minutos > 0), :glob) AS d FROM agenda.citas c WHERE c.id = :id`, { id, extra: d.extra, glob: d.duracion }, c))!.d);
    // ag-1a / A2: el médico nuevo (o el de la cita) y los estudios con médico propio que no lo siguen
    const propios = (await sel<{ m: number }>(`SELECT DISTINCT medico_id::int AS m FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL AND medico_id IS NOT NULL
        AND medico_id <> :viejo`, { id, viejo: Number(x.medico_id) || 0 }, c)).map((y) => y.m);
    const meds = [med ?? (x.medico_id ? Number(x.medico_id) : null), ...propios];
    const recursos = (await sel<{ r: number }>('SELECT recurso_id::int AS r FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL AND recurso_id IS NOT NULL', { id }, c)).map((y) => y.r);
    const choque = await conflicto(inicio, dur, meds, id, c, recursos); // ag-1c: también su sala o equipo
    if (choque && !i.forzar) return { choque };
    const fuera = i.forzar ? null : await revisarHorario(inicio, dur, meds); // ag-1a / A4
    if (fuera) return { fuera };
    await ej(`UPDATE agenda.citas SET fecha = :f, medico_id = coalesce(:m, medico_id), duracion_manual = coalesce(:dm, duracion_manual), fecha_actualizacion = now() WHERE id = :id`,
      { f: inicio, m: med, dm: durNueva, id }, c);
    if (med) await ej(`UPDATE agenda.cita_estudios SET medico_id = :m WHERE cita_id = :id AND deleted_at IS NULL AND (medico_id IS NULL OR medico_id = :viejo)`,
      { m: med, id, viejo: Number(x.medico_id) || 0 }, c);
    await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, comentario, fecha_cambio) VALUES (:c, :u, 'mover', :t, now())`,
      { c: id, u: q.uid, t: `→ ${inicio.slice(0, 16)}${med ? ` · médico #${med}` : ''}${durNueva ? ` · ${durNueva} min` : ''}` }, c);
    return { nombre: String(x.nombre), antes: String(x.antes) };
  });
  if ('choque' in r && r.choque) return { ok: false as const, conflicto: true, choque: r.choque, msg: r.choque.recurso ? `${r.choque.recurso} ya está ocupado a esa hora (${r.choque.nombre}).` : `Ya hay una cita en ese horario (${r.choque.nombre}).` };
  if ('fuera' in r && r.fuera) return { ok: false as const, conflicto: true, fuera: true, msg: `${r.fuera}.` };
  await log(q, 'mover_cita', `Cita #${id} reagendada a ${inicio}`, p, id);
  // doc-5b: con «Avisar al paciente» marcado, el aviso Cambio de cita (solo si cambió el día o la hora)
  const av = i.avisar === true && 'antes' in r && r.antes ? await avisarCambio(id, r.antes) : { hechos: [], fallos: [] };
  return { ok: true as const, msg: `${i.duracion != null && i.duracion !== '' && !i.solo_hora ? 'Duración actualizada.' : 'Cita reagendada.'}${avisos(av)}` };
}

/** Papelera: borrado lógico con motivo. Una cita cobrada no se borra (primero se anula el cobro). */
export async function eliminarCita(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_citas'), 'No tienes permiso para mandar citas a la papelera.');
  const id = Number(i.id) || 0;
  const motivo = t(i.motivo, 255) || 'Enviada a la papelera desde la Agenda';
  const r = await tx(async (c) => {
    const x = await uno<Record<string, unknown>>('SELECT * FROM agenda.citas WHERE id = :id AND deleted_at IS NULL FOR UPDATE', { id }, c);
    if (!x) throw err('Cita no encontrada.', 404, 'no_encontrado');
    if (pagada(x)) throw err('Esta cita ya está cobrada: primero anula el cobro.', 409, 'cobrada');
    const fv = await facturaVigente(id, c); // flu-2 / H9
    if (fv) throw err(`Esta cita tiene la factura ${fv} vigente: anúlala primero en Ventas.`, 409, 'factura');
    await ej('UPDATE agenda.citas SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m WHERE id = :id', { u: q.uid, m: motivo, id }, c);
    await sincronizarReclamo(c, id, q.uid); // fin-9a: el reclamo «por reclamar» de la cita se anula
    await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_anterior, comentario, fecha_cambio) VALUES (:c, :u, 'papelera', :e, :m, now())`,
      { c: id, u: q.uid, e: x.estado, m: motivo }, c);
    return { nombre: String(x.nombre), completada: x.estado === 'completada' };
  });
  await log(q, 'eliminar_cita', `Cita #${id} (${r.nombre}) a la papelera: ${motivo}`, p, id);
  if (r.completada) await devolverCita(id, await autorInv(q.uid), p); // flu-2 / H15b: sus insumos vuelven al inventario
  return { ok: true as const, msg: 'Cita enviada a la papelera.' };
}

/** Restaurar desde «Deshacer» (la misma fila vuelve tal cual). */
export async function restaurarCita(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_eliminar_citas'));
  const id = Number(i.id) || 0;
  const r = await uno<{ estado: string }>('UPDATE agenda.citas SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL WHERE id = :id AND deleted_at IS NOT NULL RETURNING estado', { id });
  if (!r) throw err('Esa cita no está en la papelera.', 404, 'no_encontrado');
  await log(q, 'restaurar_cita', `Cita #${id} restaurada`, p, id);
  if (r.estado === 'completada') await consumirCita(id, await autorInv(q.uid), p); // flu-2 / H15b: vuelve a usar sus insumos
  if (r.estado === 'completada') await tx((c) => sincronizarReclamo(c, id, q.uid)); // fin-9a: y su reclamo a la ARS
  return { ok: true as const, msg: 'Cita restaurada.' };
}
