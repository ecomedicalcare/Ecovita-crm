/** Fechas del perfil en hora de Santo Domingo (como el CRM). */
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-DO', { timeZone: 'America/Santo_Domingo', ...o });
export const fecha = (iso: string | null) => (iso ? fmt({ day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso)) : '—');
export const fechaHora = (iso: string | null) =>
  iso ? fmt({ day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(iso)) : 'Nunca';
