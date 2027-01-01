import { env } from '@/lib/env';
import { intentos, permitir } from '@/lib/limites';
import { cfgTexto } from '@/modulos/acceso/config';
import { correo } from '@/modulos/agenda/avisos/canales';

/** A quién se avisa; vacío = nadie, y la pantalla lo dice. */
export const correoAviso = async () => (env().ALERTA_ERRORES_A || await cfgTexto('smtp_admin_email', '')).trim();

/** Un correo al día como mucho por tema (si no salió, se reintenta a la hora siguiente), sin datos de pacientes. */
export async function avisarPorCorreo(tema: string, asunto: string, texto: string) {
  const para = await correoAviso();
  if (!para) return console.warn(`[respaldos] ${tema}: no hay correo a quién avisar`);
  if (await intentos(tema, 86_400)) return;
  const envio = await correo(para, 'Soporte Ecognia', `[Ecognia] ${asunto}`, texto.split('\n').map((l) => `<p>${l}</p>`).join(''), texto);
  if (envio.ok) await permitir(tema, 1, 86_400);
}
