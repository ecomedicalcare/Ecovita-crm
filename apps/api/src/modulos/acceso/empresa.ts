import { documentoFiscal, TIPOS_CONTRIBUYENTE, type EmpresaSesion } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import { imgPara } from '../docmed/archivo';
import { ponerCfg, type FilaCfg } from '../configuracion/escribir';
import { esSuper, type Quien } from '../configuracion/comun';
import { buscarPadronSin } from '../fiscal/padron';
import { cfgTexto } from './config';
import type { Peticion } from './registro';

/**
 * Seleccionar / crear empresa al entrar (pedido de Carlos, 25-nov-2026; como Kontab). Solo el usuario principal: el
 * superadministrador dueño de la instalación (no creado ni invitado por otro usuario, ni registrado desde «Solicitar
 * acceso»). Quien entra invitado por el superadmin no ve este paso. La empresa son los datos de Configuraciones › Mi
 * empresa (los del CRM ya migrados aparecen llenos): si existe, se elige; si no, se crea con el RNC (el padrón de la
 * DGII llena la razón social) y queda guardada en Mi empresa y en el Perfil tributario. Varias empresas con datos
 * separados (modelo de suscripción) quedan para el plan a futuro (docs/plan-escritorio-offline.md §6).
 */
const err = (m: string, st = 400) => new HttpError(st, m, 'validacion');

export async function esPrincipal(uid: number): Promise<boolean> {
  const u = await uno<{ ok: boolean }>(`SELECT (rol = 'superadmin' AND creado_por IS NULL AND coalesce(origen, '') NOT IN ('invitacion', 'admin', 'registro')) AS ok
    FROM seguridad.usuarios WHERE id = :uid AND deleted_at IS NULL`, { uid });
  return !!u?.ok;
}

export async function empresaActual(): Promise<EmpresaSesion | null> {
  const nombre = (await cfgTexto('clinic_name', '')).trim();
  if (!nombre) return null;
  return {
    nombre, nombre_comercial: await cfgTexto('clinic_nombre_com', ''), rnc: await cfgTexto('clinic_rnc', ''), direccion: await cfgTexto('clinic_address', ''),
    telefono: await cfgTexto('clinic_phone', ''), correo: await cfgTexto('clinic_email', ''), regimen: await cfgTexto('fis_tipo_contribuyente', 'juridica'),
    logo: (await imgPara(await cfgTexto('clinic_logo_path', ''))) || '',
  };
}

/** Crear empresa: el usuario principal o cualquier superadministrador (Carlos, 7-dic-2026). */
const puedeCrear = async (q: Quien) => esSuper(q) || (await esPrincipal(q.uid));
async function exigirPrincipal(q: Quien) {
  if (!(await puedeCrear(q))) throw new HttpError(403, 'Solo un superadministrador puede crear empresas.', 'sin_permiso');
}

/** Todo usuario con sesión ve la empresa para elegirla; crear queda para el superadministrador. */
export async function estadoEmpresa(q: Quien) {
  return { empresa: await empresaActual(), puedeCrear: await puedeCrear(q) };
}

/** Datos del padrón de la DGII para llenar el formulario (si el padrón está cargado). */
export async function padronEmpresa(q: Quien, rnc: string) {
  await exigirPrincipal(q);
  const d = rnc.replace(/\D/g, '');
  if (d.length !== 9 && d.length !== 11) return { encontrado: null };
  return { encontrado: (await buscarPadronSin(d, 1)).find((x) => x.rnc === d) ?? null };
}

export async function crearEmpresa(q: Quien, i: Record<string, unknown>, p: Peticion) {
  await exigirPrincipal(q);
  if (await empresaActual()) throw err('Ya hay una empresa creada: selecciónala. Sus datos se cambian en Configuraciones › Mi empresa.', 409);
  const t = (k: string, max = 200) => String(i[k] ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
  const doc = documentoFiscal(t('rnc', 20)), tipo = i.tipo === 'cedula' ? 'cedula' : 'rnc';
  if (!doc.tipo || doc.tipo !== tipo) throw err(tipo === 'rnc' ? 'El RNC lleva 9 dígitos.' : 'La cédula lleva 11 dígitos.');
  if (!doc.ok) throw err(`${doc.motivo}: revisa el número.`);
  const razon = t('razon_social');
  if (razon.length < 3) throw err('Escribe la razón social (el nombre legal de la empresa).');
  const correo = t('correo', 190);
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw err('El correo no es válido.');
  const regimen = TIPOS_CONTRIBUYENTE.some(([k]) => k === i.regimen) ? String(i.regimen) : tipo === 'cedula' ? 'fisica' : 'juridica';
  const f = (clave: string, valor: string, tipoCfg: FilaCfg['tipo'] = 'string'): FilaCfg => ({ clave, valor, tipo: tipoCfg });
  const filas = [f('clinic_name', razon), f('clinic_nombre_com', t('nombre_comercial') || razon), f('clinic_rnc', doc.formato.replace(/\D/g, '')),
    f('clinic_address', t('direccion', 1000), 'text'), f('clinic_phone', t('telefono', 30)), f('clinic_email', correo)];
  await ponerCfg(q, 'clinica', filas, `Creó la empresa ${razon} (${doc.formato}) al entrar`, p);
  await ponerCfg(q, 'perfil_tributario', [f('fis_tipo_contribuyente', regimen)], `Régimen fiscal de la empresa nueva: ${regimen}`, p);
  return { mensaje: `Empresa «${razon}» creada. Completa sus logos y demás datos en Configuraciones › Mi empresa.`, empresa: await empresaActual() };
}
