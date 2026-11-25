import { env } from './env';
import { permitir } from './limites';

/**
 * Aviso de errores (auditoría 2026-11, punto 9): un error no controlado de la API manda un correo a ALERTA_ERRORES_A,
 * como mucho uno cada 10 minutos (el resto queda en el log de iisnode). Sin datos de pacientes: solo la ruta, el tipo
 * y el mensaje técnico recortado. Nunca bloquea ni hace fallar la respuesta. Sin ALERTA_ERRORES_A no hace nada.
 */
export function avisarError(donde: string, resumen: Record<string, unknown>) {
  const para = env().ALERTA_ERRORES_A.trim();
  if (!para) return;
  void (async () => {
    try {
      if (!(await permitir('alerta_error', 1, 600))) return;
      const { correo } = await import('@/modulos/agenda/avisos/canales');
      const cuando = new Date().toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo', hour12: false });
      const det = JSON.stringify(resumen).slice(0, 600);
      await correo(para, 'Soporte Ecognia', `[Ecognia] Error en ${donde.slice(0, 80)}`,
        `<p>Ecognia registró un error no controlado.</p><p><b>Dónde:</b> ${donde.replace(/[<>&]/g, '')}<br><b>Cuándo:</b> ${cuando}</p><pre>${det.replace(/[<>&]/g, '')}</pre><p>Los siguientes 10 minutos de errores quedan solo en el log del servidor.</p>`,
        `Ecognia registró un error no controlado.\nDónde: ${donde}\nCuándo: ${cuando}\n${det}`);
    } catch { /* el aviso nunca debe romper nada */ }
  })();
}

/** Peticiones lentas (punto 6): todo lo que pase de 800 ms queda en el log para saber qué optimizar con datos reales. */
export function anotarLenta(metodo: string, ruta: string, ms: number) {
  if (ms > 800) console.warn(`[lenta] ${metodo} ${ruta} ${ms} ms`);
}
