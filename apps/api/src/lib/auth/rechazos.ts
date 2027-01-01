import { ej } from '../pg';

/**
 * N8-01 (auditoría de seguridad) · Quién prueba puertas cerradas. Cada permiso negado queda en la bitácora una vez cada 10
 * minutos por persona y ruta. Si en ese rato una persona choca con 10 rutas distintas, queda además como «muchos_rechazos».
 * Nunca lleva datos del registro pedido: solo la ruta sin números y el permiso.
 */
const DIEZ_MIN = 600_000, MUCHOS = 10;
const vistos = new Map<number, Map<string, number>>();

export function anotarRechazo(uid: number, ruta: string, permiso: string, ip: string | null, agente: string, ahora = Date.now()): string[] {
  const mias = vistos.get(uid) ?? new Map<string, number>();
  for (const [r, t] of mias) if (ahora - t >= DIEZ_MIN) mias.delete(r);
  if (mias.has(ruta)) return [];
  mias.set(ruta, ahora);
  if (vistos.size > 2000) vistos.clear();
  vistos.set(uid, mias);
  const acciones = mias.size === MUCHOS ? ['permiso_negado', 'muchos_rechazos'] : ['permiso_negado'];
  for (const accion of acciones)
    void (async () => ej(`INSERT INTO sistema.auditoria (usuario_id, accion, modulo, descripcion, ip, agente) VALUES (:uid, :accion, 'seguridad', :d, :ip, :ua)`, {
      uid, accion, ip, ua: agente.slice(0, 500),
      d: accion === 'permiso_negado' ? `Pidió ${ruta} sin el permiso ${permiso}` : `Chocó con ${MUCHOS} rutas sin permiso en 10 minutos; la última, ${ruta}`,
    }))().catch(() => console.error('[registro] no se pudo anotar un permiso negado'));
  return acciones;
}
