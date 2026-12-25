import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ESTADO_COMPRA, VISTAS_COMPRAS, type FacturaCompra, type VistaCompras } from '@ecovita/shared';
import { Alternar, BarraLista, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Lista, Paginacion, Tabla, TarjetasCifra } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { MAL, SUB, tono } from '../tesoreria/clases';
import * as api from './api';
import { DetalleCompra } from './DetalleCompra';
import { ModalCompra } from './ModalCompra';

/**
 * Compras › Facturas de proveedor: pulso (por pagar, vencido, comprado y retenido del mes), buscador, vistas y la lista
 * del kit; cada fila abre su detalle (pagos, pagar, anular). URL: ?vc ?qc ?pc ?ver.
 */
const COLS = 'minmax(12rem, 1.4fr) minmax(12rem, 1.6fr) 9rem 9rem 9rem 8rem 5rem';

export function Facturas() {
  const { puede } = useAuth(), crear = puede('puede_crear_contabilidad');
  const [sp, setSp] = useSearchParams(), vista = (VISTAS_COMPRAS.some(([k]) => k === sp.get('vc')) ? sp.get('vc') : 'por_pagar') as VistaCompras, page = Number(sp.get('pc')) || 1;
  const [q, setQ] = useState(sp.get('qc') ?? ''), [form, setForm] = useState<Partial<FacturaCompra> | null>(null);
  const k = api.claveLista(vista, sp.get('qc') ?? '', page), { datos: d, error, recargar } = useConsulta(k, () => api.lista(k), { mantener: true });
  const url = (c: Record<string, string | number | null>) => { const n = new URLSearchParams(sp); for (const [a, v] of Object.entries(c)) { if (!v) n.delete(a); else n.set(a, String(v)); } setSp(n, { replace: true }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== (sp.get('qc') ?? '')) url({ qc: q, pc: null }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  // ?nuevo=1 (hoja «Crear», app-3): abre «Registrar factura» y se quita de la URL
  useEffect(() => { if (!sp.get('nuevo')) return; if (crear) setForm({}); url({ nuevo: null }); }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const verId = sp.get('ver') ?? '', // fin-14c: id público (UUID)
    pu = d?.pulso, dn = (n?: number) => (n === undefined ? '—' : api.dinero(n)), buscando = Boolean(sp.get('qc'));
  return (
    <>
      <TarjetasCifra etiqueta="Compras de un vistazo" cifras={[
        { icono: 'hourglass', etiqueta: 'Por pagar', valor: dn(pu?.porPagar) },
        { icono: 'triangle-alert', etiqueta: 'Vencido', valor: dn(pu?.vencido), alerta: Boolean(pu?.vencido) },
        { icono: 'shopping-cart', etiqueta: 'Comprado este mes', valor: dn(pu?.compradoMes) },
        { icono: 'landmark', etiqueta: 'Retenido este mes', valor: dn(pu?.retenidoMes) }]} />
      <Alternar etiqueta="Vistas de compras" valor={vista} onCambiar={(v) => url({ vc: v === 'por_pagar' ? null : v, pc: null })}
        opciones={VISTAS_COMPRAS.map(([v, e, i]) => ({ valor: v, etiqueta: `${e}${d ? ` · ${d.vistas[v] ?? 0}` : ''}`, icono: i }))} />
      <Lista etiqueta="Facturas de proveedor">
        <BarraLista>
          <Buscador valor={q} onCambiar={setQ} placeholder="Buscar por proveedor, NCF, RNC o número" etiqueta="Buscar compras" />
          {crear && <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Registrar factura</Boton>}
        </BarraLista>
        {error && !d ? <Vacio caso="error" titulo="No se pudieron cargar las compras" detalle={String(error)} onReintentar={recargar} />
          : !d ? <Cargando clase="p-4" />
            : !d.items.length ? <Vacio caso={buscando ? 'sinResultados' : 'vacio'} icono={buscando ? undefined : 'file-text'} titulo={buscando ? 'Nada coincide con la búsqueda' : 'Nada en esta vista'}
              onLimpiar={buscando ? () => setQ('') : undefined}
              detalle={buscando ? 'Prueba con otro proveedor, NCF, RNC o número.' : 'Registra la factura del proveedor con su NCF: queda por pagar y entra sola en el 606.'} />
              : <Tabla etiqueta="Facturas de proveedor" cols={COLS} cabeceras={['Compra', 'Proveedor', 'Fecha', { texto: 'Total', num: true }, { texto: 'Saldo', num: true }, 'Estado']}
                paginacion={d.total > 25 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 25 + 1} hasta={(d.page - 1) * 25 + d.items.length} onIr={(p) => url({ pc: p > 1 ? p : null })} />}>
                {d.items.map((f) => {
                  const [et, t] = ESTADO_COMPRA[f.estado], abrir = () => url({ ver: f.publicId ?? f.id });
                  return (
                    <Fila key={f.id} onAbrir={abrir}>
                      <CeldaPrincipal inicio={<CajaIcono icono="file-text" tamano="lg" />} nombre={f.numero} onAbrir={abrir} detalle={f.ncf ? <Codigo>{f.ncf}</Codigo> : <small className={SUB}>Sin NCF</small>} />
                      <Celda etiqueta="Proveedor"><b>{f.proveedor}</b>{f.rnc && <small className={SUB}>{f.rnc}</small>}</Celda>
                      <Celda etiqueta="Fecha"><b>{api.fd(f.fecha)}</b>{f.vence && f.saldo > 0 && <small className={f.vencida ? MAL : SUB}>Vence {api.fd(f.vence)}</small>}</Celda>
                      <Celda etiqueta="Total" num><b>{api.dinero(f.total)}</b>{f.itbis_retenido + f.isr_retenido > 0 && <small className={SUB}>Retenido {api.dinero(f.itbis_retenido + f.isr_retenido)}</small>}</Celda>
                      <Celda etiqueta="Saldo" num><b>{f.estado === 'anulada' ? '—' : api.dinero(f.saldo)}</b></Celda>
                      <Celda etiqueta="Estado"><Insignia tono={tono(t)}>{et}</Insignia>{f.asiento && <small className={SUB}>{f.asiento}</small>}</Celda>
                      <CeldaAcciones><BotonIcono icono="eye" etiqueta={`Abrir ${f.numero}`} onClick={abrir} /></CeldaAcciones>
                    </Fila>);
                })}
              </Tabla>}
      </Lista>
      {form && <ModalCompra inicial={form} onCerrar={(id) => { setForm(null); if (id) { void recargar(); url({ ver: id }); } }} />}
      {verId && !form && <DetalleCompra id={verId} onEditar={(f) => setForm(f)} onCerrar={() => { url({ ver: null }); void recargar(); }} />}
    </>
  );
}
