import { NOMBRE_CANAL, type CanalProv } from '@ecovita/shared';
import { agotado, enLimite, marcar, sumar } from './cupo';
import { enOrden, type Prov } from './proveedores';
import type { Intento } from './sms';

/**
 * Cambio automático de proveedor (hub-3). Recorre los proveedores del canal en el orden elegido:
 *   · se salta el que está agotado (hasta medianoche, o fin de mes si su límite es mensual);
 *   · si llegó a su límite propio, lo marca agotado, avisa y pasa al siguiente;
 *   · si el proveedor responde que no hay cuota (saldo, límite, demasiados envíos), igual: lo marca, avisa y sigue;
 *   · si falla por otra cosa (credenciales, conexión), prueba con el siguiente sin marcarlo;
 *   · si el destino no sirve (número sin WhatsApp, correo inexistente) se detiene: otro proveedor no lo arreglaría.
 * Si el cambio automático está apagado, solo se usa el primero (pero igual se avisa cuando se agota).
 */
export interface Enviado extends Intento { proveedor?: string; slot?: number }

export async function enrutar(canal: CanalProv, intento: (p: Prov) => Promise<Intento>): Promise<Enviado> {
  const { lista } = await enOrden(canal);
  const nombre = NOMBRE_CANAL[canal];
  if (!lista.length) return { ok: false, error: canal === 'correo' ? 'El correo (SMTP) no está configurado (Configuraciones › Correo)' : `${nombre} no está configurado (Configuración › Notificaciones)` };
  const errores: string[] = [];
  let agotados = 0;
  const siguienteDe = (i: number) => lista[i + 1]?.nombre ?? null;
  for (const [i, p] of lista.entries()) {
    if (await agotado(canal, p.slot)) { agotados++; continue; }
    if (await enLimite(p)) {
      await marcar(p, `Llegó a su límite de ${p.limite} ${p.periodo === 'mes' ? 'al mes' : 'al día'}`, siguienteDe(i), true);
      agotados++; continue;
    }
    const r = await intento(p);
    if (r.ok) {
      await sumar(canal, p.slot);
      // Si con este envío llegó al límite, se avisa ya (no cuando falle el próximo)
      if (p.limite && (await enLimite(p))) await marcar(p, `Llegó a su límite de ${p.limite} ${p.periodo === 'mes' ? 'al mes' : 'al día'}`, siguienteDe(i), true);
      return { ...r, proveedor: p.nombre, slot: p.slot };
    }
    if (r.destinoMalo) return { ...r, proveedor: p.nombre, slot: p.slot };
    if (r.cuota) { await marcar(p, r.error ?? 'El proveedor avisó que no hay cuota', siguienteDe(i), false); agotados++; }
    errores.push(r.error ?? `${p.nombre}: no se pudo enviar`);
  }
  const todos = agotados === lista.length;
  return { ok: false, cuota: todos, error: todos ? `Todos los proveedores de ${nombre} se quedaron sin cuota por hoy.` : errores.join(' · ') || `No se pudo enviar por ${nombre}.` };
}
