/** dispositivoTipo / dispositivoNombre / dispositivoIcono de perfil.php (navegador · sistema · tipo). */
export function tipoDispositivo(ua: string): 'tablet' | 'movil' | 'pc' | 'desconocido' {
  if (!ua) return 'desconocido';
  if (/(ipad|tablet)/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return 'tablet';
  if (/(android|iphone|mobile)/i.test(ua)) return 'movil';
  return 'pc';
}

export function nombreDispositivo(ua: string): string {
  if (!ua) return 'Dispositivo desconocido';
  let n = 'Navegador';
  if (/edg\//i.test(ua)) n = 'Edge';
  else if (/opera|opr\//i.test(ua)) n = 'Opera';
  else if (/firefox/i.test(ua)) n = 'Firefox';
  else if (/chrome|crios/i.test(ua)) n = 'Chrome';
  else if (/safari/i.test(ua)) n = 'Safari';
  let so = '';
  if (/windows/i.test(ua)) so = 'Windows';
  else if (/iphone|ipad|ios/i.test(ua)) so = 'iOS';
  else if (/android/i.test(ua)) so = 'Android';
  else if (/mac os/i.test(ua)) so = 'macOS';
  else if (/linux/i.test(ua)) so = 'Linux';
  const t = tipoDispositivo(ua);
  return n + (so ? ` · ${so}` : '') + (t === 'tablet' ? ' (tablet)' : t === 'movil' ? ' (móvil)' : '');
}

export const iconoDispositivo = (ua: string) => ({ tablet: 'tablet', movil: 'smartphone', pc: 'monitor', desconocido: 'monitor' })[tipoDispositivo(ua)];

export const MOTIVOS_FALLO: Record<string, string> = {
  password_incorrecta: 'Contraseña incorrecta',
  usuario_no_existe: 'Usuario no encontrado',
  cuenta_bloqueada: 'Cuenta bloqueada',
  cuenta_inactiva: 'Cuenta desactivada',
  '2fa_incorrecto': 'Código 2FA incorrecto',
  red_frenada: 'Red frenada por intentos',
};

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-DO', { timeZone: 'America/Santo_Domingo', ...o });
export const diaHora = (iso: string | null) => (iso ? fmt({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '—');
export const hora = (iso: string | null) => (iso ? fmt({ hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '—');
