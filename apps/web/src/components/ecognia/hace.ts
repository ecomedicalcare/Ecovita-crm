/** «Actualizado ahora / hace 40 s / hace 5 min / a las 9:30 a. m.» a partir de la hora de la última consulta (ms). */
export function textoHace(en: number, ahora = Date.now()): string {
  const s = Math.max(0, Math.round((ahora - en) / 1000));
  if (s < 10) return 'Actualizado ahora';
  if (s < 60) return `Actualizado hace ${s} s`;
  if (s < 3600) return `Actualizado hace ${Math.round(s / 60)} min`;
  return `Actualizado a las ${new Intl.DateTimeFormat('es-DO', { hour: 'numeric', minute: '2-digit' }).format(en)}`;
}
