import { sel } from '@/lib/pg';
import { avisarUsuario } from './correo';
import { resumenAgente } from './huellas';
import { segLog, type Peticion } from './registro';

/**
 * Seguridad S6 (8-dic-2026): si alguien entra a una cuenta desde un navegador que esa cuenta no usó en 90 días, la persona
 * recibe un correo («¿Fuiste tú?»). Así se entera a tiempo si le robaron la contraseña. Se compara solo el sistema y el
 * navegador (no la versión), para no avisar con cada actualización.
 */
export async function avisarSiEsNuevo(uid: number, p: Peticion) {
  try {
    const previas = await sel<{ agente: string | null }>(
      `SELECT DISTINCT agente FROM seguridad.sesiones WHERE usuario_id = :uid AND creado_en > now() - interval '90 days'
          AND creado_en < now() - interval '1 minute' LIMIT 300`,
      { uid },
    );
    if (!previas.length) return; // primera vez que entra: no hay con qué comparar
    const este = resumenAgente(p.ua);
    if (previas.some((f) => resumenAgente(f.agente ?? '') === este)) return;
    await segLog('dispositivo_nuevo', `Entró desde un navegador nuevo: ${este}`, uid, p);
    const hora = new Date().toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo', dateStyle: 'long', timeStyle: 'short' });
    await avisarUsuario(uid, 'Nuevo inicio de sesión en tu cuenta', 'Nuevo inicio de sesión', [
      `Se inició sesión en tu cuenta desde ${este} el ${hora} (dirección IP ${p.ip}).`,
      'Si fuiste tú, no tienes que hacer nada. Si no, cambia tu contraseña ahora y avisa al administrador del sistema.',
    ], p);
  } catch (e) {
    console.error('[seguridad] aviso de dispositivo nuevo', (e as Error).message);
  }
}
