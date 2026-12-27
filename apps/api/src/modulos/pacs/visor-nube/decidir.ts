import { pedidoValidarVisorSchema, type RespuestaValidarVisor } from '@ecovita/shared';
import { createHash } from 'node:crypto';

/**
 * pacs-d6 · qué contesta Ecognia cuando el servidor de la nube pregunta si una clave vale. Sin base de datos (se le
 * pasan las búsquedas) para poder probar cada caso. Solo dos cosas se conceden:
 *  · mirar (GET) UN estudio con la clave del visor (`ecv_…`) creada para ese mismo estudio y sin vencer;
 *  · subir originales (POST /instances) con la clave de un puente activo (`ecp_…`, la misma de pacs-d1).
 * Todo lo demás es «no»: borrar, buscar entre todos, la API de Orthanc, claves de otro estudio o vencidas.
 */
export const hashClaveVisor = (t: string) => createHash('sha256').update(t).digest('hex');

export interface BuscadorClaves {
  /** La sesión del visor de ese hash: UID del estudio y segundos que le quedan (≤ 0 = vencida). */
  sesion(hash: string): Promise<{ uid: string; segundos: number } | null>;
  /** Si ese hash es la clave de un puente activo y sin vencer. */
  puente(hash: string): Promise<boolean>;
}

const NO: RespuestaValidarVisor = { granted: false, validity: 10 };
/** El servidor guarda el «sí» hasta 60 s para no preguntar en cada imagen; nunca más allá del vencimiento. */
const SEG_CACHE = 60;

export async function decidir(cuerpo: unknown, b: BuscadorClaves): Promise<RespuestaValidarVisor> {
  const r = pedidoValidarVisorSchema.safeParse(cuerpo);
  if (!r.success) return NO;
  const p = r.data, clave = p['token-value'].replace(/^Bearer\s+/i, '').trim();
  if (clave.length < 36) return NO;

  if (clave.startsWith('ecv_')) {
    if (p.method !== 'get' || p.level !== 'study' || !p['dicom-uid']) return NO;
    const s = await b.sesion(hashClaveVisor(clave));
    if (!s || s.segundos <= 0 || s.uid !== p['dicom-uid']) return NO;
    return { granted: true, validity: Math.max(1, Math.min(SEG_CACHE, Math.floor(s.segundos))) };
  }
  if (clave.startsWith('ecp_')) {
    if (p.method !== 'post' || p.level !== 'system' || p.uri !== '/instances') return NO;
    return (await b.puente(hashClaveVisor(clave))) ? { granted: true, validity: SEG_CACHE } : NO;
  }
  return NO;
}
