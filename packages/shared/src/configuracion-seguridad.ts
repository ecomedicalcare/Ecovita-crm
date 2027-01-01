/** Monitor de seguridad (seguridad-monitor.php del CRM) de Configuración › Seguridad y accesos › Seguridad. */
export interface MonitorSeg {
  ahora: string;
  kpi: { fallos24: number; fallosPrev: number; bloqueadas: number; conectados: number; sesiones: number; con2fa: number; activos: number; pendientes: number };
  sin2faExigido: string[];
  /** El servidor no tiene DOSFA_CLAVE: los secretos de la verificación en 2 pasos se guardan sin cifrar. */
  faltaClave2fa: boolean;
  serie: { d: string; fallos: number; ingresos: number }[];
  bloqueadas: { id: number; nombre: string; usuario: string; hasta: string; intentos: number }[];
  intentos: { usuario: string; nombre: string | null; ip: string; motivo: string; fecha: string }[];
  redes: { ip: string; n: number; cuentas: number; ultimo: string; frenada: boolean }[];
  sesiones: { id: string; uid: number; nombre: string; rol: string; ip: string; equipo: string; ico: string; inicio: string; actividad: string; actual: boolean; dosfa: boolean }[];
  inactividadMin: number;
}
