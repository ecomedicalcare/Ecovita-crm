import type { CanalProv, EstadoCanal } from '@ecovita/shared';
import { segLog, type Peticion } from '../acceso/registro';
import { e164 } from '../agenda/avisos/canales';
import { cfgPuede, err, s, type Quien } from '../configuracion/comun';
import { enviarCorreoPor } from './correo';
import { agotado, reactivar, uso } from './cupo';
import { ajustesCanal, todas } from './proveedores';
import { enviarSmsPor } from './sms';
import { enviarWaPor } from './whatsapp';

/**
 * Pantalla de proveedores (hub-3): estado de las 3 ranuras de un canal (uso de hoy y del mes, límite, agotado), probar
 * una ranura en concreto (sin cambio automático, para saber si ESA funciona) y reactivar una agotada a mano.
 */
const CANALES: CanalProv[] = ['sms', 'whatsapp', 'correo'];
const canalDe = (v: unknown): CanalProv => { const c = s(v) as CanalProv; if (!CANALES.includes(c)) throw err('Canal no reconocido.'); return c; };
const exigir = (q: Quien, c: CanalProv) => {
  if (!cfgPuede(q, c === 'correo' ? 'smtp' : 'notificaciones')) throw err(c === 'correo' ? 'Solo el superadministrador configura el correo.' : 'No tienes permiso para configurar las notificaciones.', 403, 'sin_permiso');
};

export async function estadoCanal(q: Quien, sp: URLSearchParams): Promise<EstadoCanal> {
  const c = canalDe(sp.get('canal')); exigir(q, c);
  const [ps, a] = await Promise.all([todas(c), ajustesCanal(c)]);
  const proveedores = await Promise.all(ps.map(async (p) => {
    const [u, ag] = await Promise.all([uso(c, p.slot), agotado(c, p.slot)]);
    return { slot: p.slot, tipo: p.tipo, nombre: p.nombre, listo: p.listo, activo: p.activo, usoHoy: u.hoy, usoMes: u.mes, limite: p.limite, periodo: p.periodo, agotado: ag ?? null };
  }));
  return { canal: c, respaldo: a.respaldo, orden: a.orden, proveedores };
}

export async function reactivarProveedor(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const c = canalDe(i.canal), slot = Number(i.slot); exigir(q, c);
  if (![1, 2, 3].includes(slot)) throw err('Proveedor no reconocido.');
  await reactivar(c, slot, q.uid);
  await segLog('reactivar_proveedor', `Proveedor ${slot} de ${c} reactivado a mano`, q.uid, p);
  return { mensaje: 'Proveedor reactivado: vuelve a usarse desde ya.' };
}

/** Prueba real por UNA ranura (la guardada), con el error en palabras y si fue por cuota. */
export async function probarProveedor(q: Quien, i: Record<string, unknown>, pt: Peticion) {
  const c = canalDe(i.canal), slot = Number(i.slot), para = s(i.para).trim(); exigir(q, c);
  const p = (await todas(c)).find((x) => x.slot === slot);
  if (!p) throw err('Proveedor no reconocido.');
  if (!p.listo) throw err('Completa y guarda los datos de este proveedor antes de probarlo.');
  let r;
  if (c === 'correo') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) throw err('Indica un correo válido para la prueba.');
    r = await enviarCorreoPor(p, { para, nombre: '', asunto: `✅ Prueba de ${p.nombre}`, deNombre: 'Ecognia', texto: `Si recibes este correo, ${p.nombre} funciona.`,
      html: `<div style="font-family:Arial,sans-serif;padding:20px"><h2 style="color:#059669">✅ ${p.nombre} funciona</h2><p>Este es un correo de prueba del Communication Hub.</p></div>` });
  } else {
    const tel = e164(para);
    if (!tel) throw err('Escribe un número válido para la prueba.');
    const texto = `Prueba de ${p.nombre}: si lo recibe, este proveedor funciona.`;
    r = c === 'sms' ? await enviarSmsPor(p, tel, texto) : await enviarWaPor(p, tel, { texto, vars: {}, libre: true });
  }
  await segLog('probar_proveedor', `Prueba de ${p.nombre} (${c}): ${r.ok ? 'enviada' : `falló (${r.error})`}`, q.uid, pt);
  return r.ok ? { ok: true, detalle: `Enviado por ${p.nombre} a ${para}.` } : { ok: false, error: `${r.error}${r.cuota ? ' — parece que se quedó sin cuota.' : ''}` };
}
