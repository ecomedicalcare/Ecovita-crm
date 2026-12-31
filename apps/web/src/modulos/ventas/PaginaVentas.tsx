import { useNavegacion } from '@/marco/navegacion';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { estadoVenta, PERMISOS_TOTALES, VISTAS_VENTAS, type VistaVentas } from '@ecovita/shared';
import { Chip } from '@/components/ecognia/Chips';
import { AccionesCabecera, BarraLista, BotonEnlace, Buscador, CabeceraPagina, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Lista, Pagina, Paginacion, PestanasGoo, PulsoDinero, Tabla } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { SUB, tono } from './clases';

/**
 * Ventas y facturación (fin-4a, docs/plan-finanzas.md), hecho desde cero (Carlos, 24-nov-2026: la Facturación del CRM no
 * se migra). Pulso del mes (facturado, cobrado, por cobrar, vencido; solo para quien ve los totales), buscador por cliente, número, NCF o RNC, vistas con su
 * número y la lista del kit; cada fila abre el documento. URL: ?vista ?q ?p.
 */
/** Columnas de la tabla en escritorio: documento, cliente, fecha, total, estado y acciones. */
const COLS = 'minmax(14rem, 1.6fr) minmax(12rem, 1.6fr) minmax(8rem, 1fr) minmax(9rem, 1fr) 7.5rem 7rem';
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

/** Filtros que ponen las cifras del pulso (se quitan con la ×). */
const FILTROS: Record<string, string> = { mes: 'Este mes', vencidas: 'Solo vencidas' };

/** Qué dice cada pestaña vacía (BTN-008): solo «Facturas» invita a crear la primera. */
const VACIO: Record<VistaVentas, string> = {
  facturas: 'Crea la primera factura: elige el cliente, agrega los servicios y emítela con su NCF.',
  por_cobrar: 'Ninguna factura tiene saldo pendiente.',
  cotizaciones: 'Prepara una cotización y conviértela en factura cuando el cliente acepte.',
  notas: 'No hay notas de crédito: se hacen desde una factura emitida.',
  borradores: 'No hay facturas en borrador.',
  anuladas: 'No hay documentos anulados.',
};

export default function PaginaVentas() {
  const { puede } = useAuth(), ir = useNavigate();
  const enApps = useNavegacion() === 'apps';
  const [sp, setSp] = useSearchParams(), vista = (VISTAS_VENTAS.some(([k]) => k === sp.get('vista')) ? sp.get('vista') : 'facturas') as VistaVentas;
  const page = Number(sp.get('p')) || 1, [q, setQ] = useState(sp.get('q') ?? '');
  const filtro = FILTROS[sp.get('filtro') ?? ''] ? sp.get('filtro')! : '';
  const k = api.claveLista(vista, sp.get('q') ?? '', page, filtro), { datos: d, error, recargar } = useConsulta(k, () => api.lista(k), { mantener: true, cadaMs: 60_000 });
  const urlSet = (c: Record<string, string | number | null>) => { const n = new URLSearchParams(sp); for (const [a, v] of Object.entries(c)) { if (!v || (a === 'vista' && v === 'facturas')) n.delete(a); else n.set(a, String(v)); } setSp(n, { replace: true }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== (sp.get('q') ?? '')) urlSet({ q, p: null }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Pagina>
      <CabeceraPagina icono="receipt-text" titulo="Ventas y facturación" sub="Facturas con su comprobante fiscal, cotizaciones y cobros, en un solo lugar."
        acciones={puede('puede_crear_facturas') && <AccionesCabecera celular={[
          { ico: 'shopping-cart', txt: 'POS', href: '/pos' }, { ico: 'cloud-off', txt: 'Equipos', href: '/ventas/equipos' },
          { ico: 'banknote', txt: 'Caja', href: '/ventas/caja' }, { ico: 'file-pen-line', txt: 'Cotización', href: '/ventas/nueva?tipo=cotizacion' }]}>
          <BotonEnlace href="/pos" icono="shopping-cart">POS</BotonEnlace>
          {/* map-4: en la vista aplicaciones Equipos, Caja y Nueva factura ya están en el menú propio de arriba */}
          {!enApps && <BotonEnlace href="/ventas/equipos" icono="cloud-off">Equipos</BotonEnlace>}
          {!enApps && <BotonEnlace href="/ventas/caja" icono="banknote">Caja</BotonEnlace>}
          <BotonEnlace href="/ventas/nueva?tipo=cotizacion" icono="file-pen-line">Cotización</BotonEnlace>
          {!enApps && <BotonEnlace href="/ventas/nueva" variante="primary" icono="plus">Nueva factura</BotonEnlace>}</AccionesCabecera>} />
      <PestanasGoo etiqueta="Vistas de ventas" activa={vista} onCambiar={(x) => urlSet({ vista: x, p: null })} pestanas={VISTAS_VENTAS.map(([v, t, ic]) => ({ valor: v, etiqueta: t, icono: ic, contador: d?.vistas[v] }))} />
      {PERMISOS_TOTALES.some(puede) && <PulsoDinero celdas={d?.celdas ?? undefined} etiqueta="Ventas de este mes" error={error} />}
      <Lista etiqueta="Documentos de venta">
        <BarraLista><Buscador valor={q} onCambiar={setQ} placeholder="Buscar por cliente, número, NCF o RNC" etiqueta="Buscar documentos" />
          {filtro && <Chip onQuitar={() => urlSet({ filtro: null, p: null })}>{FILTROS[filtro]}</Chip>}</BarraLista>
        {error && !d ? <Vacio caso="error" titulo="No se pudieron cargar las ventas" detalle={String(error)} onReintentar={recargar} />
          : !d ? <Cargando clase="p-4" />
            : !d.items.length ? <Vacio caso={sp.get('q') || filtro ? 'sinResultados' : 'vacio'} icono={sp.get('q') ? undefined : 'receipt-text'}
              titulo={sp.get('q') ? 'Nada coincide con la búsqueda' : filtro ? 'Nada con este filtro' : 'Todavía no hay documentos aquí'} onLimpiar={sp.get('q') || filtro ? () => { setQ(''); urlSet({ q: null, filtro: null, p: null }); } : undefined}
              detalle={sp.get('q') ? 'Prueba con otro cliente, número, NCF o RNC.' : filtro ? `No hay documentos de esta pestaña con el filtro «${FILTROS[filtro]}».` : VACIO[vista]} />
              : <Tabla etiqueta="Documentos de venta" cols={COLS} cabeceras={['Documento', 'Cliente', 'Fecha', { texto: 'Total', num: true }, 'Estado']}
                paginacion={d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 25 + 1} hasta={(d.page - 1) * 25 + d.items.length} onIr={(p) => urlSet({ p })} />}>
                {d.items.map((x) => {
                  const [et, t] = estadoVenta(x.tipo, x.estado), url = `/ventas/${x.publicId ?? x.id}`;
                  return (
                    <Fila key={x.id} onAbrir={() => ir(url)}>
                      <CeldaPrincipal inicio={<CajaIcono icono={x.tipo === 'cotizacion' ? 'file-pen-line' : 'receipt-text'} tamano="lg" />} nombre={x.numero} href={url}
                        detalle={<span className="flex flex-wrap items-center gap-2">{x.ncf ? <Codigo>{x.ncf}</Codigo> : <small className={SUB}>{x.tipo === 'cotizacion' ? 'Cotización' : 'Sin NCF todavía'}</small>}<small className={SUB}>{x.items} línea{x.items === 1 ? '' : 's'}</small></span>} />
                      <Celda etiqueta="Cliente"><b>{x.cliente_nombre}</b>{x.cliente_rnc && <small className={SUB}>{x.cliente_rnc}</small>}</Celda>
                      <Celda etiqueta="Fecha"><b>{fd(x.fecha)}</b>{x.vence && x.tipo === 'factura' && <small className={x.estado === 'vencida' ? 'text-xs text-destructive-texto' : SUB}>Vence {fd(x.vence)}</small>}</Celda>
                      <Celda etiqueta="Total" num><b>{api.dinero(x.total, x.moneda)}</b>{x.saldo > 0 && x.pagado > 0 && <small className={SUB}>Saldo {api.dinero(x.saldo, x.moneda)}</small>}</Celda>
                      <Celda etiqueta="Estado"><Insignia tono={tono(t)}>{et}</Insignia></Celda>
                      <CeldaAcciones><BotonEnlace href={url} tamano="sm" icono="eye">Abrir</BotonEnlace></CeldaAcciones>
                    </Fila>);
                })}
              </Tabla>}
      </Lista>
    </Pagina>
  );
}
