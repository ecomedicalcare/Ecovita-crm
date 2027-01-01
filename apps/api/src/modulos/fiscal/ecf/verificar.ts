import { documentoFiscal, type PasoVerificacion, type VerificacionEcf } from '@ecovita/shared';
import { cifradoPropio } from '@/lib/cifrado';
import { uno } from '@/lib/pg';
import { salir } from '@/lib/salida';
import type { Peticion } from '../../acceso/registro';
import { exigirCfg, type Quien } from '../../configuracion/comun';
import { ponerCfg } from '../../configuracion/escribir';
import { err } from '../../ventas/comun';
import { registrarLog } from '../../perfil/registro';
import { abrirP12, type P12 } from './certificado';
import { estatusServicios, pedirSemilla, validarSemilla } from './dgii';
import { ajustesEcf, estadoEcf, huellaActual } from './estado';
import { firmarXml, verificarFirma } from './firma';
import { leerSecreto } from './secretos';

/**
 * «Verificar» del asistente (fin-5b): corre, en orden, cada comprobación de la configuración y dice cuál pasó, cuál
 * falló y por qué. Directo: requisitos, emisor, cifrado, certificado, firma, secuencias, servicios de la DGII y la
 * autenticación real (semilla → firmarla → token). Proveedor: requisitos, emisor, cifrado, datos, conexión y secuencias.
 * Se guarda con la huella de la configuración: solo una verificación correcta y vigente deja activar el e-CF.
 */
type Paso = Omit<PasoVerificacion, 'ms'>;
async function correr(pasos: PasoVerificacion[], clave: string, titulo: string, fn: () => Promise<Omit<Paso, 'clave' | 'titulo'>>) {
  const t0 = Date.now();
  try { pasos.push({ clave, titulo, ...(await fn()), ms: Date.now() - t0 }); }
  catch (e) { pasos.push({ clave, titulo, ok: false, detalle: (e as Error).message || 'Error', ms: Date.now() - t0 }); }
}
const omitir = (pasos: PasoVerificacion[], clave: string, titulo: string, motivo: string) => pasos.push({ clave, titulo, ok: false, detalle: `No se probó: ${motivo}`, ms: 0 });

export async function verificarEcf(q: Quien, p: Peticion): Promise<VerificacionEcf> {
  exigirCfg(q, 'facturacion_electronica');
  const a = await ajustesEcf(), pasos: PasoVerificacion[] = [];
  await correr(pasos, 'requisitos', 'Requisitos de la DGII', async () => a.requisitos.autorizacion && a.requisitos.certificado
    ? { ok: true, detalle: 'Autorizado como emisor electrónico y con certificado digital.' }
    : { ok: false, detalle: 'Marca en el paso 1 que la DGII ya te autorizó como emisor electrónico y que tienes el certificado.' });
  await correr(pasos, 'emisor', 'RNC del emisor', async () => {
    const d = documentoFiscal(a.rnc);
    return d.ok && d.tipo === 'rnc' ? { ok: true, detalle: [a.razon, `RNC ${d.formato}`].filter(Boolean).join(' · ') } : { ok: false, detalle: 'El RNC de la clínica falta o no es válido: corrígelo en Configuración › Clínica › Mi empresa.' };
  });
  await correr(pasos, 'cifrado', 'Resguardo de las claves', async () => cifradoPropio()
    ? { ok: true, detalle: 'Certificado y claves cifrados con la clave propia del servidor (ECF_CLAVE_CIFRADO).' }
    : { ok: null, detalle: 'Cifrados, pero con una clave derivada: pide poner ECF_CLAVE_CIFRADO en el .env del servidor (recomendado).' });
  if (a.conector === 'directo') {
    let p12: P12 | null = null;
    await correr(pasos, 'certificado', 'Certificado digital', async () => {
      const b = await leerSecreto('certificado');
      if (!b) return { ok: false, detalle: 'Sube el certificado .p12 en el paso 3.' };
      p12 = abrirP12(b, (await leerSecreto('clave_certificado'))?.toString('utf8') ?? '');
      const i = p12.info;
      if (i.dias < 0) return { ok: false, detalle: `Vencido desde ${i.hasta.slice(0, 10)}: renuévalo con tu entidad certificadora.` };
      return { ok: i.dias <= 30 ? null : true, detalle: `${i.titular} · ${i.emisor} · vence ${i.hasta.slice(0, 10)}${i.dias <= 30 ? ` (en ${i.dias} días: renuévalo pronto)` : ''}` };
    });
    const cert = p12 as P12 | null;
    if (cert) await correr(pasos, 'firma', 'Firma digital de prueba', async () => {
      const x = firmarXml('<Prueba><Emisor>' + a.rnc.replace(/\D/g, '') + '</Emisor><Fecha>' + new Date().toISOString() + '</Fecha></Prueba>', cert.llave, cert.certB64);
      return verificarFirma(x, cert.cert) ? { ok: true, detalle: 'Firmó un XML de prueba (RSA-SHA256) y la firma se comprobó con el certificado.' } : { ok: false, detalle: 'La firma de prueba no se pudo comprobar.' };
    });
    else omitir(pasos, 'firma', 'Firma digital de prueba', 'falta un certificado válido.');
    await secuencias(pasos);
    await correr(pasos, 'servicios', 'Servicios de la DGII', async () => ({ ok: true, detalle: `Responde: ${await estatusServicios(a.urls.estatus)}` }));
    if (cert) await correr(pasos, 'autenticacion', `Autenticación con la DGII (${a.ambiente})`, async () => {
      const semilla = await pedirSemilla(a.urls.base, a.ambiente);
      const r = await validarSemilla(a.urls.base, a.ambiente, firmarXml(semilla, cert.llave, cert.certB64));
      return { ok: true, detalle: `La DGII aceptó la firma y entregó el token${r.expira ? ` (vence ${r.expira})` : ''}.` };
    });
    else omitir(pasos, 'autenticacion', `Autenticación con la DGII (${a.ambiente})`, 'falta un certificado válido.');
  } else {
    const pr = a.proveedor, key = await leerSecreto('proveedor_api_key');
    await correr(pasos, 'proveedor', 'Datos del proveedor', async () => {
      const falta = [!pr.nombre && 'nombre', !/^https:\/\//.test(pr.url) && 'URL (https://…)', !key && 'clave de la API', !pr.ruta_emitir && 'ruta para emitir', !pr.ruta_estado && 'ruta para consultar el estado'].filter(Boolean);
      return falta.length ? { ok: false, detalle: `Falta: ${falta.join(', ')}.` } : { ok: true, detalle: `${pr.nombre} · ${pr.url}` };
    });
    await correr(pasos, 'conexion', `Conexión con ${pr.nombre || 'el proveedor'}`, async () => {
      if (!/^https:\/\//.test(pr.url) || !key) return { ok: false, detalle: 'No se probó: completa la URL y la clave de la API.' };
      const h: Record<string, string> = { Accept: 'application/json' };
      if (pr.auth === 'bearer') h.Authorization = `Bearer ${key.toString('utf8')}`; else h[pr.auth_header || 'X-Api-Key'] = key.toString('utf8');
      const r = await salir(`${pr.url.replace(/\/+$/, '')}/${pr.ruta_prueba.replace(/^\/+/, '')}`, { headers: h, signal: AbortSignal.timeout(20_000) });
      if (r.status === 401 || r.status === 403) return { ok: false, detalle: `El proveedor rechazó la clave de la API (${r.status}).` };
      return r.ok ? { ok: true, detalle: `Respondió ${r.status}: la clave es aceptada.` } : { ok: false, detalle: `El proveedor respondió ${r.status} en la ruta de prueba.` };
    });
    await secuencias(pasos);
  }
  const ok = pasos.every((x) => x.ok !== false), huella = await huellaActual(a);
  const r = (await uno<{ id: number; fecha: string }>(`INSERT INTO finanzas.ecf_verificaciones (conector, ambiente, ok, pasos, huella, creado_por) VALUES (:c, :a, :ok, :pasos::jsonb, :h, :u)
    RETURNING id::int AS id, creado_en::text AS fecha`, { c: a.conector, a: a.ambiente, ok, pasos: JSON.stringify(pasos), h: huella, u: q.uid }))!;
  await registrarLog(q.uid, 'verificar_ecf', 'finanzas', `Verificó la facturación electrónica (${a.conector}, ${a.ambiente}): ${ok ? 'todo correcto' : `${pasos.filter((x) => x.ok === false).length} paso(s) con error`}`, p);
  return { id: r.id, fecha: r.fecha, conector: a.conector, ambiente: a.ambiente, ok, pasos, por: '' };
}

async function secuencias(pasos: PasoVerificacion[]) {
  await correr(pasos, 'secuencias', 'Secuencias e-NCF autorizadas', async () => {
    const r = await uno<{ e31: number; e32: number }>(`SELECT
        coalesce(sum(greatest(s.hasta - coalesce(s.actual, s.desde - 1), 0)) FILTER (WHERE upper(t.codigo) = 'E31'), 0)::int AS e31,
        coalesce(sum(greatest(s.hasta - coalesce(s.actual, s.desde - 1), 0)) FILTER (WHERE upper(t.codigo) = 'E32'), 0)::int AS e32
      FROM finanzas.ncf_secuencias s JOIN finanzas.ncf_tipos t ON t.id = s.ncf_tipo_id WHERE s.deleted_at IS NULL AND coalesce(s.activo, false)
        AND (s.vence_el IS NULL OR s.vence_el >= (now() AT TIME ZONE 'America/Santo_Domingo')::date)`);
    const { e31 = 0, e32 = 0 } = r ?? {};
    if (!e32) return { ok: false, detalle: 'No hay e-NCF E32 (consumo) disponibles: agrega la secuencia autorizada en Comprobantes.' };
    return { ok: e31 ? true : null, detalle: `E32: ${e32.toLocaleString('es-DO')} disponibles · E31: ${e31 ? e31.toLocaleString('es-DO') : 'ninguno (no podrás dar crédito fiscal)'}` };
  });
}

/** Activar o volver al papel. Activar pide la verificación correcta y vigente. */
export async function cambiarModo(q: Quien, on: boolean, p: Peticion) {
  exigirCfg(q, 'facturacion_electronica');
  if (on && !(await estadoEcf(q)).puede_activar) throw err('Primero verifica la configuración y que todo salga correcto (si cambiaste algo, verifica de nuevo).');
  await ponerCfg(q, 'facturacion_electronica', [{ clave: 'ecf_modo', valor: on ? 'electronico' : 'papel', tipo: 'string' }], on ? 'Activó la facturación electrónica' : 'Volvió a facturar con NCF de papel', p);
  await registrarLog(q.uid, on ? 'activar_ecf' : 'desactivar_ecf', 'finanzas', on ? 'Activó la facturación electrónica (e-CF)' : 'Volvió a facturar con NCF de papel (serie B)', p);
  return { mensaje: on ? 'Facturación electrónica activada: las facturas nuevas salen como e-CF.' : 'Listo: se vuelve a facturar con NCF de papel (serie B).' };
}
