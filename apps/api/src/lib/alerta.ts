import { env } from './env';
import { permitir } from './limites';
import { UMBRAL_LENTA_MS } from './medicion';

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

/**
 * Peticiones lentas (punto 6; cap-1 baja el umbral a la meta de 500 ms y dice en qué se fue el tiempo). Con el servidor
 * saturado serían miles de líneas: como mucho 30 por minuto y, al pasar el minuto, cuántas se callaron.
 */
let minuto = 0, escritas = 0, calladas = 0;
export function anotarLenta(ruta: string, ms: number, m?: { db: number; n: number }) {
  if (ms <= UMBRAL_LENTA_MS) return;
  const ahora = Math.floor(Date.now() / 60_000);
  if (ahora !== minuto) {
    if (calladas) console.warn(`[lenta] ${calladas} peticiones lentas más en el último minuto (sin detalle)`);
    (minuto = ahora), (escritas = 0), (calladas = 0);
  }
  if (++escritas > 30) { calladas++; return; }
  console.warn(`[lenta] ${ruta} ${Math.round(ms)} ms${m ? ` (base ${Math.round(m.db)} ms en ${m.n} consultas)` : ''}`);
}
