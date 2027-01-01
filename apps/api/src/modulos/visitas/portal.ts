import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { enlaceConPase, esNumeroVisita, normalizarClave, rutaValidar, type DocPortal, type SesionPortal } from '@ecovita/shared';
import { claveDe } from '@/lib/claves';
import { HttpError } from '@/lib/http';
import { intentos, permitir } from '@/lib/limites';
import { uno } from '@/lib/pg';
import { anotarValidacion, crearPase } from '@/lib/validacion';
import { exigirEntregaPublica } from '../clinico/barrera';
import { centroVal } from '../certificados/validar';
import { claveCoincide } from './clave';
import { docsVisita, type DocInterno } from './visita';

/**
 * qr-2b · Portal del paciente (V3–V4, Carlos, 18-dic-2026). Se entra con el número de la visita, la clave del ticket y
 * la fecha de nacimiento: 5 intentos fallidos cada 10 minutos por conexión y por visita. La sesión dura 30 minutos y
 * va firmada con la huella de la clave, así que reimprimir el ticket la cierra. Cada documento listo trae un pase de descarga para su
 * página de /validar, donde quedan la descarga, la bitácora, la retención por cobro (fin-13) y la entrega en PACS.
 */
const MIN_SESION = 30;
const Entrada = z.object({ numero: z.string().max(20), clave: z.string().max(20), nacimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
type Fila = { id: number; numero: string; paciente_id: number; dia: string; cita_id: number | null; huella: string | null; vencida: boolean;
  vence: string | null; nac: string | null; nombre: string };

const SQL = `SELECT v.id::int, v.numero, v.paciente_id::int, v.dia::text AS dia, v.cita_id::int, v.clave_huella AS huella,
    (v.clave_vence IS NULL OR v.clave_vence < now()) AS vencida, to_char(v.clave_vence, 'YYYY-MM-DD') AS vence,
    to_char(p.fecha_nacimiento, 'YYYY-MM-DD') AS nac, p.nombre
  FROM documentos.visitas v JOIN clinico.pacientes p ON p.id = v.paciente_id AND p.deleted_at IS NULL WHERE v.deleted_at IS NULL`;

const firma = (id: number, exp: number, huella: string) =>
  createHmac('sha256', claveDe('portal')).update(`portal:${id}:${exp}:${huella}`).digest('hex').slice(0, 32);
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const NO_COINCIDE = 'Los datos no coinciden con los del ticket. Revise el número de visita, la clave y su fecha de nacimiento.';

async function fallo(resultado: string, ip: string, status: number, msg: string, codigo: string, numero = ''): Promise<never> {
  await anotarValidacion('portal', resultado, ip, 'entrar');
  if (resultado !== 'limite') await Promise.all([permitir(`portal:${ip}`, 5, 600), numero && permitir(`portal:${numero}`, 5, 600)]);
  throw new HttpError(status, msg, codigo);
}

/** Entra al portal: número + clave + fecha de nacimiento → sesión de 30 minutos con los documentos. */
export async function entrarPortal(cuerpo: unknown, ip: string): Promise<SesionPortal> {
  const e = Entrada.safeParse(cuerpo);
  if (!e.success) throw new HttpError(400, 'Escriba el número de visita, la clave y su fecha de nacimiento.', 'datos');
  const numero = e.data.numero.trim().toUpperCase(), clave = normalizarClave(e.data.clave);
  if ((await intentos(`portal:${ip}`, 600)) >= 5 || (await intentos(`portal:${numero}`, 600)) >= 5)
    await fallo('limite', ip, 429, 'Demasiados intentos. Espere 10 minutos o pida ayuda en el centro médico.', 'limite');
  if (!esNumeroVisita(numero) || !clave) await fallo('formato', ip, 403, NO_COINCIDE, 'no_coincide');
  const v = await uno<Fila>(`${SQL} AND v.numero = :n`, { n: numero });
  if (!v?.huella || !claveCoincide(clave!, v.huella)) await fallo('no_coincide', ip, 403, NO_COINCIDE, 'no_coincide', numero);
  if (!v!.nac || v!.nac !== e.data.nacimiento) await fallo('no_coincide', ip, 403, NO_COINCIDE, 'no_coincide', numero);
  if (v!.vencida) await fallo('vencida', ip, 410, 'La clave de este ticket venció. Pida un ticket nuevo en el centro médico.', 'vencida');
  await anotarValidacion('portal', 'ok', ip, 'entrar');
  return sesion(v!);
}

/** Vuelve a leer los documentos con una sesión vigente (al recargar la página o tocar «Actualizar»). */
export async function leerPortal(token: string | null, ip: string): Promise<SesionPortal> {
  const m = /^(\d{10})\.(\d{1,12})\.([a-f0-9]{32})$/.exec(token ?? '');
  const exp = m ? Number(m[1]) : 0, id = m ? Number(m[2]) : 0;
  const v = m && exp > Date.now() / 1000 ? await uno<Fila>(`${SQL} AND v.id = :id`, { id }) : null;
  const bueno = !!v?.huella && !v.vencida && timingSafeEqual(Buffer.from(m![3]!), Buffer.from(firma(id, exp, v.huella)));
  if (!bueno) {
    await anotarValidacion('portal', 'sesion', ip, 'leer');
    throw new HttpError(401, 'Su sesión terminó. Entre de nuevo con su clave.', 'sesion');
  }
  await anotarValidacion('portal', 'ok', ip, 'leer');
  return sesion(v!, exp);
}

async function sesion(v: Fila, exp = Math.floor(Date.now() / 1000) + MIN_SESION * 60): Promise<SesionPortal> {
  const [docs, c] = await Promise.all([docsVisita({ paciente: v.paciente_id, dia: v.dia, cita: v.cita_id }), centroVal()]);
  return {
    sesion: `${exp}.${v.id}.${firma(v.id, exp, v.huella!)}`, vence: new Date(exp * 1000).toISOString(),
    visita: { numero: v.numero, fecha: dmy(v.dia), paciente: v.nombre.trim().split(/\s+/)[0] ?? '', clave_vence: v.vence ? dmy(v.vence) : '' },
    clinica: { nombre: c.nombre, logo: c.logo || null, telefono: c.telefono, whatsapp: c.whatsapp },
    docs: await Promise.all(docs.map(docPortal)),
  };
}

/** Lo que el portal muestra de cada documento y, si está listo, su enlace de descarga con pase. */
export async function docPortal(d: DocInterno): Promise<DocPortal> {
  const base = { tipo: d.tipo, titulo: d.titulo, numero: d.numero, estado: d.estado };
  if (d.estado === 'anulado') return { ...base, enlace: null, aviso: 'Este documento fue anulado.' };
  if (d.estado === 'proceso') return { ...base, enlace: null, aviso: 'Aparecerá aquí cuando esté listo.' };
  if (d.tipo === 'evaluacion' || !d.token) return { ...base, enlace: null, aviso: 'Se entrega en el centro médico.' };
  if (d.tipo === 'pacs') {
    try { await exigirEntregaPublica(d.orden, d.entregado); await exigirEntregaPublica(d.orden_mapa ?? null, d.entregado); } catch (e) {
      if (e instanceof HttpError) return { ...base, enlace: null, aviso: 'Está listo y firmado. Para recibirlo, pase por el centro o comuníquese con nosotros.' };
      throw e;
    }
  }
  const token = d.token.trim().toLowerCase();
  return { ...base, enlace: enlaceConPase(rutaValidar(d.tipo, token), crearPase(d.tipo, token).pase), aviso: null };
}
