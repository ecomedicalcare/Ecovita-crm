import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boton, BotonIcono, Icono, SelloValidado, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { telonAbrir } from '@/lib/telon';
import { prepararPwa } from './offline/pwa';
import { cajeros } from './offline/pin';
import { esSinRed, useOffline } from './offline/useOffline';
import type { VentaOffline } from './offline/venta';
import * as vt from '../ventas/api';
import { FINAL } from '../ventas/doc/Cliente';
import * as api from './api';
import { Cabeza, type Cab } from './Cabeza';
import { Catalogo } from './Catalogo';
import { Cifras, fmt } from './Cifras';
import { Cobro } from './Cobro';
import { ModalLinea } from './ModalLinea';
import { Recibo } from './Recibo';
import { CitaMedico } from './CitaMedico';
import { useVenta } from './useVenta';
import { useMenuPos } from './menu/useMenuPos';
import './pos.css';

/**
 * POS (pos-1, docs/plan-pos.md): pantalla aparte para la 2 en 1 de recepción, solo en modo claro y pensada para el dedo.
 * Catálogo a la izquierda, recibo en vivo a la derecha; «Cobrar» emite la factura de Ventas con su NCF, registra el cobro
 * en el turno de caja, deja caer el sello y saca el ticket térmico. Menú ⋯, pago mixto y caja desde aquí: pos-2.
 * pos-3: sin internet sigue cobrando con los números reservados del equipo (cola cifrada y ticket con la leyenda del modelo
 * de la DGII); `sinSesion` es el cajero que entró con su PIN.
 */
const CAB0: Cab = { cliente: { ...FINAL }, condicion: 'contado', ncf_tipo_id: 0, notas: '', medico_id: 0, cita_id: 0, vendedor_id: 0, sucursal_id: 0 };
type Editando = { item: api.ItemPos; k?: string } | null;

/** Solo claro: quita el oscuro mientras el POS está abierto y lo devuelve al salir. */
function useSoloClaro() {
  useEffect(() => {
    const raiz = document.documentElement, antes = raiz.getAttribute('data-theme');
    raiz.removeAttribute('data-theme');
    return () => { if (antes) raiz.setAttribute('data-theme', antes); };
  }, []);
}

type Hecha = api.Vendida & { cambio: number; offline?: VentaOffline };

export default function PaginaPos({ sinSesion }: { sinSesion?: { id: number; nombre: string } }) {
  useSoloClaro();
  useEffect(() => void telonAbrir('.pos-top__t'), []);
  useEffect(prepararPwa, []);
  const { usuario } = useAuth(), activa = !sinSesion;
  const cat = useConsulta(api.claveCatalogo, api.catalogo, { activa }), base = useConsulta('/api/ventas/catalogo', () => vt.catalogo(''), { activa });
  const caja = useConsulta(vt.claveCaja, vt.caja, { mantener: true, cadaMs: 60_000, activa });
  const off = useOffline(!!sinSesion, cat.datos, base.datos), enLinea = useEnLinea();
  // pos-5: equipo activado y este cajero sin PIN → si se va el internet y se recarga, no podría entrar a vender
  const equipoId = off.equipo?.id ?? 0;
  useEffect(() => { if (!equipoId || sinSesion || !usuario) return;
    void cajeros().then((l) => { if (!l.some((c) => c.id === usuario.id)) toast('warn', 'Este equipo cobra sin internet, pero no tienes PIN aquí: créalo en ⋯ › Sin conexión para poder entrar si se va el internet.'); }).catch(() => undefined);
  }, [equipoId, sinSesion, usuario?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (sinSesion && enLinea && off.pendientes) toast('info', `Volvió el internet: entra con tu usuario para subir ${off.pendientes === 1 ? 'la venta' : `las ${off.pendientes} ventas`} hechas sin conexión.`); }, [sinSesion, enLinea]); // eslint-disable-line react-hooks/exhaustive-deps
  const catDatos = cat.datos ?? off.cache?.catalogo, baseDatos = base.datos ?? off.cache?.base;
  const v = useVenta(baseDatos?.impuestos ?? []);
  const [uuid, setUuid] = useState(() => api.nuevoUuid());
  const [cab, setCab] = useState<Cab>(CAB0), [edita, setEdita] = useState<Editando>(null), [cobrando, setCobrando] = useState(false), [oc, setOc] = useState(false);
  const [hecha, setHecha] = useState<Hecha | null>(null), [verRecibo, setVerRecibo] = useState(false);
  const sinCaja = !sinSesion && !!caja.datos && !caja.datos.mia, bloqueada = sinCaja && !!caja.datos?.ajustes.obligatoria && cab.condicion === 'contado';
  const cajero = sinSesion ?? (usuario ? { id: usuario.id, nombre: usuario.nombreCompleto } : null);

  const vender = async (pagos: api.Pago[], recibido: number) => {
    setOc(true);
    const venta = { ...cab, lineas: v.lineasVenta(), pagos }, cambio = Math.max(0, recibido - v.totales.total);
    try {
      // Sin sesión (PIN) o sin red conocida por el navegador: ni se intenta la API (no se espera el tiempo máximo)
      if (sinSesion || !navigator.onLine) throw Object.assign(new Error('Sin conexión'), { status: 0 });
      const r = await api.vender({ ...venta, uuid });
      setCobrando(false); setHecha({ ...r, cambio });
      if (r.aviso) toast('warn', r.aviso); else toast('ok', r.mensaje);
      // qr-3 (Carlos 23-dic-2026): detrás de la factura, el ticket del portal si la venta lleva algo clínico
      void vt.imprimirTicket(r.id, undefined, () => void import('../docmed/pdf/recibo').then((x) => x.ticketAlCobrar('factura', r.id)));
      caja.recargar();
    } catch (e) {
      // pos-3: sin internet, con el equipo activado, la venta sigue con los números reservados (mismo UUID: nunca se duplica)
      if (!esSinRed(e) || !off.equipo || !cajero) { toast('error', e instanceof Error ? e.message : String(e)); return; }
      if (!sinSesion && !(await confirmar({ title: 'No hay conexión', text: 'La venta se emite sin conexión con los números reservados de este equipo y se sube sola al volver el internet.', confirmButtonText: 'Cobrar sin conexión', icon: 'warning' })).isConfirmed) return;
      try {
        const o = await off.vender(uuid, venta, cajero);
        setCobrando(false); setHecha({ id: 0, numero: o.numero, ncf: o.ncf, mensaje: '', recibos: [], aviso: '', cambio, offline: o });
        toast('ok', `Venta ${o.numero} guardada sin conexión.`);
      } catch (x) { toast('error', x instanceof Error ? x.message : String(x)); }
    } finally { setOc(false); }
  };
  const credito = async () => {
    if ((await confirmar({ title: '¿Emitir a crédito?', html: `Se emite la factura por <b>RD$ ${fmt(v.totales.total)}</b> y queda por cobrar a <b>${cab.cliente.nombre}</b>.`, confirmButtonText: 'Emitir', icon: 'question' })).isConfirmed) void vender([], 0);
  };
  const nueva = () => { v.limpiar(); setCab({ ...CAB0, vendedor_id: cab.vendedor_id, sucursal_id: cab.sucursal_id }); setHecha(null); setVerRecibo(false); setUuid(api.nuevoUuid()); };
  // flu-1 (D3): con servicios en el recibo, la cita necesita su médico (si hay médicos registrados)
  const medicos = catDatos?.medicos ?? [], faltaMedico = medicos.length > 0 && !cab.medico_id && v.lineas.some((l) => l.item.tipo !== 'producto');
  const [marcarMedico, setMarcarMedico] = useState(false);
  const cobrar = () => {
    if (hecha || !v.lineas.length || oc) return;
    if (faltaMedico) { setMarcarMedico(true); toast('warn', 'Elige el médico de la cita (arriba del recibo).'); return; }
    if (cab.condicion === 'credito') void credito(); else if (!bloqueada && v.totales.total > 0) setCobrando(true);
  };
  const menu = useMenuPos({ v, cab, setCab, cab0: CAB0, caja, hecha: !!hecha, nueva, cobrar, off, sinSesion: !!sinSesion });
  const lineaEd = edita?.k ? v.lineas.find((l) => l.k === edita.k) : undefined;

  const pie = hecha ? (
    <div className="pos-fin">
      <SelloValidado texto={hecha.offline ? 'SIN CONEXIÓN' : 'EMITIDA'} detalle={hecha.ncf ? `NCF ${hecha.ncf}` : hecha.numero} tono={hecha.offline ? 'acento' : 'ok'} />
      {hecha.cambio > 0 && <p className="pos-cambio"><span>Cambio</span><Cifras valor={hecha.cambio} /></p>}
      <div className="pos-fin__acts">
        <Boton variante="ghost" icono="printer" onClick={() => (hecha.offline ? off.reimprimir(hecha.offline) : void vt.imprimirTicket(hecha.id))}>Reimprimir</Boton>
        {!hecha.offline && <Link className="ck-btn ck-btn--ghost" to={`/ventas/${hecha.id}`}><Icono n="file-text" /> Ver factura</Link>}
        <Boton variante="primary" icono="plus" onClick={nueva} autoFocus>Nueva venta</Boton>
      </div>
    </div>
  ) : (
    <div className="pos-cobrar">
      {bloqueada && <p className="ck-hint pos-aviso"><Icono n="lock" /> Abre tu turno de caja para cobrar.</p>}
      {cab.condicion === 'credito'
        ? <Boton variante="primary" icono="calendar-clock" className="pos-cobrar__b" disabled={!v.lineas.length || oc} ocupado={oc} onClick={cobrar}>Emitir a crédito</Boton>
        : <Boton variante="primary" icono="hand-coins" className="pos-cobrar__b" disabled={!v.lineas.length || bloqueada || !(v.totales.total > 0)} onClick={cobrar} title="F4">
          Cobrar <Cifras valor={v.totales.total} /></Boton>}
    </div>
  );

  return (
    <div className="pos">
      <header className="pos-top">
        {!sinSesion && <Link className="ck-btn ck-btn--ghost" to="/ventas" aria-label="Volver a Ventas"><Icono n="arrow-left" /> <span className="pos-ocultable">Ventas</span></Link>}
        <h1 className="pos-top__t"><Icono n="shopping-cart" /> Punto de venta</h1>
        {sinSesion ? (enLinea
          // pos-5: volvió la red y el cajero entró con PIN: sin sesión no se sube nada; que entre con su usuario y se sube solo
          ? <span className="pos-caja is-cerrada is-volvio" role="status"><Icono n="wifi" /> Volvió la conexión{off.pendientes ? ` · ${off.pendientes} por subir` : ''}. <Link to="/login" state={{ desde: '/pos' }}>Entrar para subir</Link></span>
          : <span className="pos-caja is-cerrada"><Icono n="cloud-off" /> Sin conexión{off.pendientes ? ` · ${off.pendientes} por subir` : ''}</span>) : <>
          <span className={`pos-caja${sinCaja ? ' is-cerrada' : ''}`}>
            <Icono n={sinCaja ? 'lock' : 'lock-open'} /> {!caja.datos ? 'Caja…' : sinCaja ? 'Caja cerrada' : `Caja ${caja.datos.mia!.numero}`}
            {sinCaja && <button type="button" className="pos-caja__abrir" onClick={menu.abrirCaja}>Abrir</button>}
          </span>
          {off.pendientes > 0 && <span className="pos-caja is-cerrada"><Icono n="cloud-off" /> {off.pendientes} por subir</span>}</>}
        <span className="pos-top__u pos-ocultable"><Icono n="user-round" /> {cajero?.nombre}</span>
        <BotonIcono icono="ellipsis" etiqueta={`Más opciones${menu.apartadas ? ` (${menu.apartadas} apartadas)` : ''}`} className={menu.apartadas ? 'pos-mas is-aviso' : 'pos-mas'} onClick={(e) => menu.abrir(e.currentTarget)} />
      </header>
      <main className={`pos-cuerpo${verRecibo || hecha ? ' ver-recibo' : ''}`}>
        {!catDatos ? <div className="eco-esqueleto pos-cat" aria-busy="true"><i /><i /><i /></div>
          : <Catalogo items={catDatos.items} categorias={catDatos.categorias} enRecibo={v.enRecibo} onAgregar={(it) => !hecha && v.agregar(it)}
            onMantener={(it) => !hecha && setEdita({ item: it, k: v.lineas.find((l) => l.item.id === it.id)?.k })} />}
        <Recibo lineas={v.lineas} totales={v.totales} totalDe={v.totalDe} pie={pie}
          cabeza={<><Cabeza cab={cab} tipos={baseDatos?.tipos ?? []} onCambiar={(c) => setCab((x) => ({ ...x, ...c, ...(c.cliente ? { cita_id: 0 } : {}) }))} />
            <CitaMedico medicos={medicos} medicoId={cab.medico_id} citaId={cab.cita_id} cliente={{ tipo: cab.cliente.tipo, id: cab.cliente.id }} enLinea={!sinSesion}
              falta={marcarMedico && faltaMedico} onCambiar={(c) => setCab((x) => ({ ...x, ...c }))} /></>}
          onCantidad={(k, n) => v.poner(k, { cantidad: n })} onQuitar={v.quitar} onEditar={(k) => { const l = v.lineas.find((x) => x.k === k); if (l && !hecha) setEdita({ item: l.item, k }); }} />
      </main>
      {!hecha && v.lineas.length > 0 && <button type="button" className="pos-movil" onClick={() => setVerRecibo((x) => !x)} aria-expanded={verRecibo}>
        <Icono n={verRecibo ? 'layout-grid' : 'receipt'} /> {verRecibo ? 'Catálogo' : `Recibo · ${v.lineas.length}`} <Cifras valor={v.totales.total} /></button>}
      {edita && <ModalLinea item={edita.item} cantidad={lineaEd?.cantidad ?? 1} precio={lineaEd?.precio ?? edita.item.precio} enRecibo={!!lineaEd} onCerrar={() => setEdita(null)}
        onQuitar={() => { if (lineaEd) v.quitar(lineaEd.k); setEdita(null); }}
        onGuardar={(c, p) => { if (lineaEd) v.poner(lineaEd.k, { cantidad: c, precio: p }); else v.agregar(edita.item, c, p); setEdita(null); }} />}
      {cobrando && <Cobro total={v.totales.total} ocupado={oc} onCerrar={() => setCobrando(false)} onCobrar={(p, rec) => void vender(p, rec)} />}
      {menu.modales}
    </div>
  );
}

/** ¿Hay red? (cambia con los eventos online/offline del navegador). */
function useEnLinea() {
  const [v, setV] = useState(() => navigator.onLine);
  useEffect(() => { const on = () => setV(true), off = () => setV(false); window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); }; }, []);
  return v;
}
