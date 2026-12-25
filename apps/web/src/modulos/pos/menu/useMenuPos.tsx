import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EstadoCaja } from '@ecovita/shared';
import { abrirMenu, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import * as vt from '../../ventas/api';
import type { Cab } from '../Cabeza';
import type { useVenta } from '../useVenta';
import { ModalAbrirCaja, ModalApartadas, ModalAtajos, ModalDescuento, type Apartada } from './Modales';
import type { useOffline } from '../offline/useOffline';

/**
 * Menú ⋯ del POS (pos-2, docs/plan-pos.md §2): descuento, cotización, pre-factura (borrador), apartar y retomar ventas,
 * limpiar, abrir o cerrar la caja del turno, cambiar de cajero y los atajos del teclado (F2 buscar, F4 cobrar, F6
 * descuento, F7 apartar, F8 nueva venta). Las ventas apartadas viven solo en memoria: no quedan datos del cliente en el equipo.
 */
const ModalCierre = lazy(() => import('../../ventas/caja/ModalCierre').then((x) => ({ default: x.ModalCierre })));
const ModalOffline = lazy(() => import('../offline/ModalOffline').then((x) => ({ default: x.ModalOffline })));
type Venta = ReturnType<typeof useVenta>;
type Modal = '' | 'descuento' | 'abrir' | 'cerrar' | 'apartadas' | 'atajos' | 'offline';
interface Ctx { v: Venta; cab: Cab; setCab: (c: Cab) => void; cab0: Cab; caja: { datos?: EstadoCaja; recargar: () => void }; hecha: boolean; nueva: () => void; cobrar: () => void;
  /** pos-3: el estado sin conexión; con `sinSesion` (entró con PIN) se ocultan las acciones que necesitan internet. */
  off: ReturnType<typeof useOffline>; sinSesion: boolean }

export function useMenuPos({ v, cab, setCab, cab0, caja, hecha, nueva, cobrar, off, sinSesion }: Ctx) {
  const ir = useNavigate(), { salir } = useAuth();
  const [modal, setModal] = useState<Modal>(''), [apartadas, setApartadas] = useState<Apartada[]>([]), sec = useRef(0);
  const vacia = !v.lineas.length, mia = caja.datos?.mia ?? null, pct = v.lineas[0]?.descuento_pct ?? 0;

  /** BTN-004: lo que necesita una venta en curso avisa por qué no responde (recibo vacío o venta ya emitida). */
  const conVenta = (f: () => void) => () => (hecha ? toast('info', 'Esta venta ya se emitió: toca «Nueva venta» para empezar otra.') : vacia ? toast('info', 'Agrega un servicio al recibo primero.') : f());
  const apartar = conVenta(() => {
    setApartadas((a) => [...a, { id: ++sec.current, cuando: new Date(), cab, lineas: v.lineas, total: v.totales.total }]);
    v.limpiar(); setCab(cab0); toast('info', 'Venta apartada: la retomas desde ⋯ › Ventas apartadas.');
  });

  const retomar = async (a: Apartada) => {
    if (!vacia && !(await confirmar({ title: '¿Reemplazar la venta actual?', text: 'La venta en pantalla se pierde (apártala antes si la necesitas).', confirmButtonText: 'Reemplazar', icon: 'warning' })).isConfirmed) return;
    v.cargar(a.lineas); setCab(a.cab); setApartadas((l) => l.filter((x) => x.id !== a.id)); setModal('');
  };
  /** Cotización o pre-factura (borrador de factura) con lo que hay en el recibo; la cotización sale en el ticket. */
  const guardarComo = async (tipo: 'cotizacion' | 'factura') => {
    try {
      const r = await vt.guardar({ id: 0, tipo, cliente: cab.cliente, fecha: '', vence: '', ncf_tipo_id: cab.ncf_tipo_id || null, moneda: 'DOP', notas: cab.notas, lineas: v.lineasVenta() });
      toast('ok', tipo === 'cotizacion' ? `${r.mensaje} Sale el ticket de la cotización.` : `${r.mensaje} Queda en Ventas como borrador para emitirla después.`,
        { accion: { txt: 'Ver', fn: () => ir(`/ventas/${r.id}`) } });
      if (tipo === 'cotizacion') void vt.imprimirTicket(r.id);
      nueva();
    } catch (e) { toast('error', (e as Error).message); }
  };
  const limpiar = async () => { if (!vacia && (await confirmar({ title: '¿Limpiar la venta?', text: 'Se quitan todos los servicios del recibo.', confirmButtonText: 'Limpiar', icon: 'warning' })).isConfirmed) nueva(); };
  const cambiarCajero = async () => {
    if (!vacia && !(await confirmar({ title: '¿Cambiar de cajero?', text: 'Se cierra tu sesión y la venta en pantalla se pierde.', confirmButtonText: 'Cerrar sesión', icon: 'warning' })).isConfirmed) return;
    await salir(); ir('/login', { replace: true, state: { desde: '/pos' } });
  };

  const abrir = (btn: HTMLElement) => abrirMenu(btn, [
    { txt: pct ? `Descuento (${pct}%)` : 'Descuento a la venta', ico: 'percent', fn: conVenta(() => setModal('descuento')) },
    !sinSesion && { txt: 'Guardar como cotización', ico: 'file-pen-line', fn: conVenta(() => void guardarComo('cotizacion')) },
    !sinSesion && { txt: 'Pre-factura (borrador)', ico: 'clipboard-list', fn: conVenta(() => void guardarComo('factura')) },
    { txt: 'Apartar la venta', ico: 'circle-pause', fn: apartar },
    { txt: `Ventas apartadas${apartadas.length ? ` (${apartadas.length})` : ''}`, ico: 'rotate-ccw', fn: () => setModal('apartadas') },
    { txt: 'Limpiar la venta', ico: 'eraser', fn: vacia ? () => toast('info', 'El recibo ya está vacío.') : () => void limpiar(), danger: true },
    '-',
    !sinSesion && (mia ? { txt: `Cerrar caja ${mia.numero}`, ico: 'lock', fn: () => setModal('cerrar') } : { txt: 'Abrir caja', ico: 'lock-open', fn: () => setModal('abrir') }),
    !sinSesion && { txt: off.pendientes ? `Sin conexión (${off.pendientes} por subir)` : 'Sin conexión…', ico: 'cloud-off', fn: () => setModal('offline') },
    !sinSesion && { txt: 'Cambiar de cajero', ico: 'user-round', fn: () => void cambiarCajero() },
    { txt: 'Atajos del teclado', ico: 'keyboard', fn: () => setModal('atajos') },
  ]);

  // Atajos: no se disparan con un modal abierto (los modales del kit atrapan el teclado)
  const atajo = useRef<(e: KeyboardEvent) => void>(() => undefined);
  atajo.current = (e) => {
    if (modal || document.querySelector('.ck-modal')) return;
    const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? '');
    const buscar = () => document.querySelector<HTMLInputElement>('[data-pos-busca]')?.focus();
    const acc: Record<string, () => void> = { F2: buscar, F4: cobrar, F6: () => !vacia && !hecha && setModal('descuento'), F7: apartar, F8: () => (hecha ? nueva() : void limpiar()) };
    const f = e.key === '/' && !escribiendo ? buscar : acc[e.key];
    if (f) { e.preventDefault(); f(); }
  };
  useEffect(() => { const h = (e: KeyboardEvent) => atajo.current(e); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);

  const cerrarCaja = (ok: boolean) => { setModal(''); if (ok) caja.recargar(); };
  const modales = <Suspense fallback={null}>
    {modal === 'descuento' && <ModalDescuento actual={pct} onCerrar={() => setModal('')} onAplicar={(p) => { v.descuento(p); setModal(''); }} />}
    {modal === 'abrir' && <ModalAbrirCaja sugerido={caja.datos?.ajustes.fondo_sugerido ?? 0} onCerrar={cerrarCaja} />}
    {modal === 'cerrar' && mia && caja.datos && <ModalCierre c={mia} ajustes={caja.datos.ajustes} onCerrar={cerrarCaja} />}
    {modal === 'apartadas' && <ModalApartadas lista={apartadas} onCerrar={() => setModal('')} onRetomar={(a) => void retomar(a)} onBorrar={(id) => setApartadas((l) => l.filter((x) => x.id !== id))} />}
    {modal === 'atajos' && <ModalAtajos onCerrar={() => setModal('')} />}
    {modal === 'offline' && <ModalOffline equipo={off.equipo} onCambio={off.recargar} onSubir={off.subir} onCerrar={() => setModal('')} />}
  </Suspense>;
  return { abrir, modales, apartadas: apartadas.length, abrirCaja: () => setModal('abrir') };
}
