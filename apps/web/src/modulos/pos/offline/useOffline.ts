import { useCallback, useEffect, useState } from 'react';
import type { PdfVenta } from '@ecovita/shared';
import { api } from '@/lib/api';
import { imprimirDoc } from '../../agenda/imprimir';
import type { Catalogo } from '../../ventas/api';
import { documentoTicketFactura } from '../../ventas/pdf/ticket';
import type { CatalogoPos, Venta } from '../api';
import { contarCola } from './db';
import { equipoLocal, sincronizar, type EquipoLocal } from './equipo';
import { subirCola } from './subida';
import { toast } from '@/kit';
import { guardarCache, leerCache, pdfSinConexion, venderSinConexion, type CachePos, type VentaOffline } from './venta';

/**
 * Lo sin conexión del POS en un solo lugar (pos-3). Con internet y el equipo activado: guarda el catálogo y los ajustes del
 * ticket, y pone sus bloques al día. Sin internet: el catálogo sale de lo guardado y la venta va a la cola cifrada con su
 * ticket. El ticket se arma con código ya cargado (import estático) para que funcione aunque no haya red.
 */
export function useOffline(sinSesion: boolean, cat: CatalogoPos | undefined, base: Catalogo | undefined) {
  const [cache, setCache] = useState<CachePos | null>(null), [equipo, setEquipo] = useState<EquipoLocal | null>(null), [pendientes, setPend] = useState(0);
  const recargar = useCallback(() => void (window.isSecureContext ? Promise.all([leerCache(), equipoLocal(), contarCola()]) : Promise.reject(new Error('sin HTTPS')))
    .then(([c, e, n]) => { setCache(c); setEquipo(e); setPend(n); }).catch(() => undefined), []);
  useEffect(recargar, [recargar]);

  // Con internet y el equipo activado: el catálogo y los ajustes quedan guardados para cuando falte la red
  useEffect(() => {
    if (!equipo || sinSesion || !cat || !base) return;
    void api<Pick<PdfVenta, 'centro' | 'cfg'>>('/api/ventas/pdf_ajustes', { cache: 'no-store' })
      .then((ajustes) => guardarCache({ catalogo: cat, base, ajustes })).then(() => leerCache()).then(setCache).catch(() => undefined);
  }, [equipo, sinSesion, cat, base]);
  // pos-4: con sesión, lo vendido sin conexión se sube solo (al abrir y cada vez que vuelve la red) y luego se ponen al día los números
  const subir = useCallback(async (avisar = false) => {
    if (sinSesion || !navigator.onLine) return;
    const r = await subirCola().catch(() => null);
    if (r?.subidas) toast('ok', `${r.subidas} ${r.subidas === 1 ? 'venta hecha sin conexión subida' : 'ventas hechas sin conexión subidas'}: ya son facturas en Ventas.`);
    if (r?.revisar) toast('warn', `${r.revisar} ${r.revisar === 1 ? 'venta sin conexión necesita' : 'ventas sin conexión necesitan'} revisión: ⋯ › Sin conexión.`);
    else if (avisar && r && !r.subidas) toast('info', r.sinRed ? 'Sin conexión con el servidor: se intentará de nuevo.' : 'No había ventas por subir.');
    await sincronizar().catch(() => undefined);
    recargar();
  }, [sinSesion, recargar]);
  const equipoId = equipo?.id ?? 0; // solo cuando cambia el equipo (recargar() crea un objeto nuevo cada vez)
  useEffect(() => { if (equipoId && !sinSesion) void subir(); }, [equipoId, sinSesion, subir]);
  useEffect(() => { const h = () => void subir(); window.addEventListener('online', h); return () => window.removeEventListener('online', h); }, [subir]);
  // pos-4: el equipo le dice al CRM cuántas ventas tiene sin subir (aviso de la campanita y Ventas › Equipos sin conexión)
  useEffect(() => {
    if (!equipoId || sinSesion || !navigator.onLine) return;
    void equipoLocal().then((e) => e && api('/api/ventas/pos_pulso', { method: 'POST', body: JSON.stringify({ token: e.token, pendientes }) })).catch(() => undefined);
  }, [equipoId, sinSesion, pendientes]);

  const imprimir = useCallback((v: VentaOffline, c: CachePos | null) => { if (c) imprimirDoc(documentoTicketFactura(pdfSinConexion(v, c.ajustes))); }, []);
  const vender = useCallback(async (uuid: string, venta: Venta, cajero: { id: number; nombre: string }) => {
    const r = await venderSinConexion(uuid, venta, cajero);
    setPend((n) => n + 1);
    imprimir(r, cache ?? (await leerCache()));
    return r;
  }, [cache, imprimir]);

  return { cache, equipo, pendientes, recargar, vender, subir, reimprimir: (v: VentaOffline) => imprimir(v, cache) };
}

/** ¿El error fue por falta de red (y no un rechazo de la API)? */
export const esSinRed = (e: unknown) => (e as { status?: number })?.status === 0 || (e as { codigo?: string })?.codigo === 'red' || !navigator.onLine;
