import { documentoFiscal, PASOS_CERT, type Certificacion, type ConteoCert, type EstadoPasoCert, type PasoCert } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { urlApp } from '../../acceso/correo';
import { cfgPuede, exigirCfg, type Quien } from '../../configuracion/comun';
import { ponerCfg } from '../../configuracion/escribir';
import { registrarLog } from '../../perfil/registro';
import { err } from '../../ventas/comun';
import { abrirP12 } from './certificado';
import { ajustesEcf } from './estado';
import { leerSecreto } from './secretos';

/**
 * Certificación e-CF (fin-6): el avance de los 12 pasos de la DGII. Los automáticos se comprueban con los datos del
 * sistema (RNC, certificado, e-CF aceptados en Certificación, ambiente); los demás se marcan a mano con su nota, número
 * de solicitud y fecha. «Pasar a producción» cambia el ambiente (hay que volver a probar la conexión) solo al final.
 */
const ESTADOS: EstadoPasoCert[] = ['pendiente', 'en_curso', 'listo'];

async function autos(): Promise<{ a: Record<string, PasoCert['auto']>; conteo: ConteoCert[]; amb: Certificacion['ambiente']; modo: Certificacion['modo'] }> {
  const aj = await ajustesEcf(), rnc = documentoFiscal(aj.rnc);
  let cert: PasoCert['auto'] = { ok: false, detalle: 'No hay certificado: súbelo en Configuraciones › Finanzas › Facturación electrónica.' };
  const b = await leerSecreto('certificado');
  if (b) try { const i = abrirP12(b, (await leerSecreto('clave_certificado'))?.toString('utf8') ?? '').info; cert = { ok: i.dias >= 0, detalle: `${i.titular} · vence ${i.hasta.slice(0, 10)}${i.dias < 0 ? ' (vencido)' : ''}` }; }
  catch (e) { cert = { ok: false, detalle: (e as Error).message }; }
  const conteo = await sel<ConteoCert>(`SELECT 'E' || tipo AS tipo, count(*) FILTER (WHERE estado IN ('aceptado', 'aceptado_condicional'))::int AS aceptados,
      count(*) FILTER (WHERE estado = 'rechazado')::int AS rechazados, count(*) FILTER (WHERE estado IN ('pendiente', 'en_proceso', 'error'))::int AS otros
    FROM finanzas.ecf_envios WHERE ambiente = 'certificacion' GROUP BY tipo ORDER BY tipo`);
  const ac = conteo.reduce((s, x) => s + x.aceptados, 0), pend = conteo.reduce((s, x) => s + x.otros, 0);
  const datos: PasoCert['auto'] = !ac ? { ok: null, detalle: aj.ambiente === 'certificacion' ? 'Todavía no hay e-CF aceptados en Certificación: emite los del set de pruebas.' : `El ambiente está en «${aj.ambiente}»: cámbialo a Certificación para las pruebas.` }
    : { ok: pend ? null : true, detalle: `${ac} aceptado(s) en Certificación: ${conteo.map((x) => `${x.tipo} ${x.aceptados}${x.rechazados ? ` (${x.rechazados} rechazado)` : ''}`).join(' · ')}${pend ? ` · ${pend} esperando a la DGII` : ''}` };
  return {
    a: {
      requisitos: rnc.ok && rnc.tipo === 'rnc' ? { ok: true, detalle: `RNC ${rnc.formato} · ${aj.razon}` } : { ok: false, detalle: 'Falta el RNC válido en Configuraciones › Mi empresa.' },
      certificado: cert, pruebas_datos: datos, simulacion: datos,
      urls_recepcion: { ok: null, detalle: 'La recepción de e-CF de otros emisores se habilita en la próxima ronda (fin-6b).' },
      completada: aj.ambiente === 'produccion' && aj.modo === 'electronico' ? { ok: true, detalle: 'Facturando e-CF en Producción.' } : { ok: null, detalle: `Ambiente actual: ${aj.ambiente}; facturación ${aj.modo === 'electronico' ? 'electrónica activa' : 'con NCF de papel'}.` },
    },
    conteo, amb: aj.ambiente, modo: aj.modo,
  };
}

export async function leerCertificacion(q: Quien): Promise<Certificacion> {
  exigirCfg(q, 'facturacion_electronica');
  const { a, conteo, amb, modo } = await autos();
  const filas = new Map((await sel<{ paso: string; estado: EstadoPasoCert; nota: string; referencia: string; fecha: string | null; por: string; actualizado: string }>(`SELECT c.paso, c.estado,
      coalesce(c.nota, '') AS nota, coalesce(c.referencia, '') AS referencia, to_char(c.fecha, 'YYYY-MM-DD') AS fecha, c.actualizado_en::text AS actualizado,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.actualizado_por), '') AS por FROM finanzas.ecf_certificacion c`)).map((x) => [x.paso, x]));
  const pasos: PasoCert[] = PASOS_CERT.map((d, i) => {
    const f = filas.get(d.clave), au = a[d.clave] ?? null;
    const estado: EstadoPasoCert = d.modo === 'auto' ? (au?.ok ? 'listo' : f?.estado === 'en_curso' ? 'en_curso' : 'pendiente') : (f?.estado ?? 'pendiente');
    return { ...d, n: i + 1, estado, auto: au, nota: f?.nota ?? '', referencia: f?.referencia ?? '', fecha: f?.fecha ?? null, por: f?.por ?? '', actualizado: f?.actualizado ?? null };
  });
  const base = urlApp('fe').replace(/^\/fe$/, '(dominio del sistema)/fe');
  return { pasos, progreso: Math.round((pasos.filter((x) => x.estado === 'listo').length / pasos.length) * 100), ambiente: amb, modo, conteo,
    urls: { recepcion: `${base}/recepcion/api/ecf`, aprobacion: `${base}/aprobacioncomercial/api/ecf`, autenticacion: `${base}/autenticacion/api/semilla` }, puede: cfgPuede(q, 'facturacion_electronica') };
}

export async function marcarPaso(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'facturacion_electronica');
  const d = PASOS_CERT.find((x) => x.clave === i.paso);
  if (!d) throw err('Ese paso no existe.');
  if (d.modo === 'auto') throw err('Este paso se comprueba solo con los datos del sistema.');
  const estado = ESTADOS.includes(i.estado as EstadoPasoCert) ? (i.estado as EstadoPasoCert) : 'pendiente';
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(i.fecha ?? '')) ? String(i.fecha) : null;
  const nota = String(i.nota ?? '').trim().slice(0, 500), ref = String(i.referencia ?? '').trim().slice(0, 80);
  if (d.clave === 'completada' && estado === 'listo') {
    const aj = await ajustesEcf();
    if (aj.ambiente !== 'produccion' || aj.modo !== 'electronico') throw err('Para dar la certificación por completada, pasa a Producción, prueba la conexión y activa la facturación electrónica.');
  }
  await ej(`INSERT INTO finanzas.ecf_certificacion (paso, estado, nota, referencia, fecha, actualizado_por, actualizado_en) VALUES (:paso, :estado, :nota, :ref, :fecha, :u, now())
    ON CONFLICT (paso) DO UPDATE SET estado = excluded.estado, nota = excluded.nota, referencia = excluded.referencia, fecha = excluded.fecha, actualizado_por = excluded.actualizado_por, actualizado_en = now()`,
  { paso: d.clave, estado, nota: nota || null, ref: ref || null, fecha, u: q.uid });
  await registrarLog(q.uid, 'certificacion_ecf', 'facturacion_electronica', `Certificación e-CF · ${d.titulo}: ${estado === 'listo' ? 'listo' : estado === 'en_curso' ? 'en curso' : 'pendiente'}${ref ? ` (${ref})` : ''}`, p);
  return { mensaje: estado === 'listo' ? `«${d.titulo}» listo.` : `«${d.titulo}» guardado.` };
}

/** Cambia el ambiente (Certificación para las pruebas, Producción al final). La verificación anterior deja de valer. */
export async function cambiarAmbiente(q: Quien, amb: string, p: Peticion) {
  exigirCfg(q, 'facturacion_electronica');
  if (!['pruebas', 'certificacion', 'produccion'].includes(amb)) throw err('Ambiente no válido.');
  if (amb === 'produccion' && !(await uno(`SELECT 1 AS x FROM finanzas.ecf_certificacion WHERE paso = 'declaracion' AND estado = 'listo'`)))
    throw err('Antes de pasar a Producción marca la declaración jurada (paso 11) como lista.');
  const antes = await ajustesEcf();
  if (antes.ambiente === amb) return { mensaje: `Ya estás en ${amb}.` };
  // Otro ambiente = otra verificación: se vuelve al papel hasta probar la conexión y activar de nuevo (no se factura a ciegas)
  await ponerCfg(q, 'facturacion_electronica', [{ clave: 'ecf_ambiente', valor: amb, tipo: 'string' }, ...(antes.modo === 'electronico' ? [{ clave: 'ecf_modo', valor: 'papel', tipo: 'string' as const }] : [])],
    `Cambió el ambiente del e-CF a ${amb}`, p);
  return { mensaje: `Ambiente: ${amb}. Prueba la conexión con la DGII y activa la facturación electrónica en Configuraciones › Finanzas › Facturación electrónica.` };
}
