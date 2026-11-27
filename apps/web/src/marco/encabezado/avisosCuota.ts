import { useEffect } from 'react';
import { NOMBRE_CANAL, type AvisoCuota, type AvisoNcf } from '@ecovita/shared';
import { toast } from '@/kit';

/**
 * hub-3: aviso de proveedor sin cuota (SMS, WhatsApp o correo). En la campanita (pestaña Sistema) mientras dure, y además
 * un mensaje emergente UNA vez por aviso y por equipo (localStorage «cuota_avisados»), con el botón para ir a configurarlo.
 */
export const rutaCuota = (a: AvisoCuota) => `/configuracion/hub?s=${a.canal === 'correo' ? 'smtp' : 'notificaciones'}`;
export const textoCuota = (a: AvisoCuota) => `${a.proveedor} se quedó sin cuota de ${NOMBRE_CANAL[a.canal]}`;
export const subCuota = (a: AvisoCuota) => (a.siguiente ? `Ahora envía ${a.siguiente} · ${a.motivo}` : `No hay otro proveedor activo: los ${NOMBRE_CANAL[a.canal]} no salen · ${a.motivo}`);

/** fin-2: texto del aviso de una secuencia de comprobantes. */
export const textoNcf = (a: AvisoNcf) => (a.estado === 'ecf_sin_respuesta' ? `El e-CF ${a.serie} lleva ${a.disponibles} horas sin respuesta de la DGII (el límite es 72)`
  : a.estado === 'agotada' ? `Se agotaron los comprobantes ${a.serie}: no se pueden emitir facturas de ese tipo`
  : a.estado === 'vencida' ? `La secuencia ${a.serie} está vencida: registra la nueva autorización de la DGII`
    : a.estado === 'por_agotarse' ? `Quedan ${a.disponibles.toLocaleString('es-DO')} comprobantes ${a.serie}` : `La secuencia ${a.serie} vence el ${a.vence ?? ''}`);

export function useAvisosCuota(avisos: AvisoCuota[] | undefined, ir: (ruta: string) => void) {
  useEffect(() => {
    if (!avisos?.length) return;
    let vistos: number[] = [];
    try { vistos = JSON.parse(localStorage.getItem('cuota_avisados') ?? '[]') as number[]; } catch { /* sin almacenamiento */ }
    const nuevos = avisos.filter((a) => !vistos.includes(a.id));
    for (const a of nuevos) toast(a.siguiente ? 'warn' : 'error', `${textoCuota(a)}. ${a.siguiente ? `Los mensajes siguen saliendo por ${a.siguiente}.` : 'No hay otro proveedor activo: no salen hasta que se reactive.'}`,
      { ms: 12_000, accion: { txt: 'Ver proveedores', fn: () => ir(rutaCuota(a)) } });
    if (nuevos.length) try { localStorage.setItem('cuota_avisados', JSON.stringify([...vistos, ...nuevos.map((a) => a.id)].slice(-50))); } catch { /* idem */ }
  }, [avisos, ir]);
}
