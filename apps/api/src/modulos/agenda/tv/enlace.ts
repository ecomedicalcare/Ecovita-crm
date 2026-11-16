import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { EnlaceTv } from '@ecovita/shared';
import { ej } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../../acceso/config';
import type { Peticion } from '../../acceso/registro';
import { exigir, hoyRd, log, puede, type Quien } from '../comun';

/**
 * Enlace de la pantalla de la sala (/tv?t=…, no pide iniciar sesión) y llamado de prueba (apiTvEnlace / apiLlamarPrueba
 * de api-agenda.php). El enlace (la clave tv_token) lo ve, crea y cambia solo quien puede configurar el sistema;
 * cambiarlo invalida el anterior en las pantallas que lo tengan abierto.
 */
export async function tokenValido(t: string | null): Promise<boolean> {
  const g = (await cfgTexto('tv_token', '')).trim();
  if (!g || !t) return false;
  const a = Buffer.from(g), b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function enlaceTv(q: Quien): Promise<EnlaceTv> {
  const compartir = puede(q, 'puede_configurar_sistema');
  const clinica = (await cfgTexto('clinic_nombre_com', '')) || (await cfgTexto('clinic_name', '')) || 'la clínica';
  return { compartir, token: compartir ? (await cfgTexto('tv_token', '')).trim() || null : null, clinica };
}

export async function crearEnlaceTv(q: Quien, p: Peticion) {
  exigir(puede(q, 'puede_configurar_sistema'), 'Necesitas el permiso «Configurar el sistema» para crear el enlace de la pantalla.');
  const token = randomBytes(16).toString('hex');
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
      VALUES ('tv_token', :v, 'string', 'agenda_tv', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { v: token, u: q.uid });
  recargarConfig();
  await log(q, 'tv_enlace', 'Enlace de la pantalla de turnos (re)generado desde la Agenda', p);
  return { ok: true as const, msg: 'Enlace de la pantalla listo.', token };
}

export async function llamadoPrueba(q: Quien, p: Peticion) {
  exigir(puede(q, 'puede_cambiar_estado') || puede(q, 'puede_configurar_sistema'));
  await ej(`INSERT INTO agenda.sala_llamados (fecha, cita_id, turno, por) VALUES (:f, NULL, NULL, 'prueba')`, { f: hoyRd() });
  await log(q, 'tv_prueba', 'Llamado de prueba enviado a la pantalla de turnos', p);
  return { ok: true as const, msg: 'Llamado de prueba enviado. La pantalla debe sonar en unos segundos (si se activó el sonido en ella).' };
}
