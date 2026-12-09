import type { PortalCotizacion, PortalFactura } from '@ecovita/shared';
import { Celda, Filas, Icono, Vacio, fecha, money } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Dato } from '../empresas/ficha/Salud';
import { claveDinero, dinero } from './api';

const EST_COT: Record<PortalCotizacion['estado'], [string, string]> = {
  abierta: ['info', 'Por aceptar'], aceptada: ['ok', 'Aceptada'], facturada: ['ok', 'Facturada'], vencida: ['', 'Vencida'], anulada: ['danger', 'Anulada'],
};
const EST_FAC: Record<PortalFactura['estado'], [string, string]> = {
  borrador: ['', 'Borrador'], por_cobrar: ['info', 'Por pagar'], parcial: ['warn', 'Pago parcial'], pagada: ['ok', 'Pagada'], vencida: ['danger', 'Vencida'], anulada: ['danger', 'Anulada'],
};
/** Cada documento abre su página pública (la del QR): ahí se ve, se descarga y la cotización se acepta. */
const enlace = (token: string, descargar = false) => `/validar/factura?token=${encodeURIComponent(token)}${descargar ? '&descargar=1' : ''}`;

/**
 * Cotizaciones, facturas y saldo de la empresa en el portal (empresas-7, plan-empresas §10). Sin borradores ni anuladas.
 */
export function DocumentosPortal() {
  const { datos: d, error } = useConsulta(claveDinero, dinero);
  if (error) return <Vacio error icono="circle-x" titulo="No se pudieron cargar los documentos" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const t = d.saldo.tramos, vencido = t.d0_30 + t.d31_60 + t.d60;
  return (
    <div className="ck-apilado">
      <section className="ck-card grid grid-cols-2 gap-4 p-4 sm:grid-cols-4" aria-label="Estado de cuenta">
        <Dato n={money(d.saldo.por_cobrar)} t="Saldo pendiente" />
        <Dato n={money(t.por_vencer)} t="Por vencer" />
        <Dato n={money(vencido)} t="Vencido" tono={vencido > 0.004 ? 'text-destructive-texto' : ''} />
        <Dato n={money(t.d60)} t="Vencido hace más de 60 días" tono={t.d60 > 0.004 ? 'text-destructive-texto' : ''} />
      </section>
      <section className="ck-card ck-lista" aria-label="Cotizaciones">
        <div className="ck-lista__tools"><h2 className="m-0 flex items-center gap-2 text-base font-bold"><Icono n="file-text" /> Cotizaciones</h2></div>
        {!d.cotizaciones.length ? <Vacio icono="file-text" titulo="Sin cotizaciones" detalle="Cuando la clínica te envíe una cotización, aquí la ves y la aceptas." />
          : <Filas etiqueta="Cotizaciones" cols="minmax(10rem, 1.3fr) minmax(7rem, .8fr) minmax(8rem, .9fr) minmax(8rem, 1fr) 4.5rem" cabeceras={['Cotización', 'Válida hasta', 'Total', 'Estado']}>
            {d.cotizaciones.map((c) => { const e = EST_COT[c.estado];
              return (
                <div key={c.id} role="row" className="ck-fila">
                  <div className="ck-fila__main ck-rec" role="cell"><span className="ck-rec__t"><span className="ck-rec__name">{c.numero}</span><span className="ck-rec__sub">{fecha(c.fecha)}</span></span></div>
                  <Celda etiqueta="Válida hasta"><span className="tabular-nums">{c.vence ? fecha(c.vence) : '—'}</span></Celda>
                  <Celda etiqueta="Total"><span className="tabular-nums">{money(c.total)}</span></Celda>
                  <Celda etiqueta="Estado"><span className={`ck-tag${e[0] ? ` ck-tag--${e[0]}` : ''}`}>{e[1]}</span></Celda>
                  <div className="ck-fila__acts" role="cell">
                    {c.token && <a className="ck-iconbtn" href={enlace(c.token)} target="_blank" rel="noopener" aria-label={`${c.estado === 'abierta' ? 'Ver y aceptar' : 'Ver'} la cotización ${c.numero}`}>
                      <Icono n={c.estado === 'abierta' ? 'circle-check' : 'eye'} /></a>}
                  </div>
                </div>); })}
          </Filas>}
      </section>
      <section className="ck-card ck-lista" aria-label="Facturas">
        <div className="ck-lista__tools"><h2 className="m-0 flex items-center gap-2 text-base font-bold"><Icono n="receipt-text" /> Facturas</h2></div>
        {!d.facturas.length ? <Vacio icono="receipt-text" titulo="Sin facturas" detalle="Aquí verás las facturas de tu empresa con su saldo." />
          : <Filas etiqueta="Facturas" cols="minmax(11rem, 1.3fr) minmax(7rem, .8fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, 1fr) 4.5rem" cabeceras={['Factura', 'Vence', 'Total', 'Saldo', 'Estado']}>
            {d.facturas.map((f) => { const e = EST_FAC[f.estado], nombre = f.ncf || f.numero;
              return (
                <div key={f.id} role="row" className="ck-fila">
                  <div className="ck-fila__main ck-rec" role="cell"><span className="ck-rec__t"><span className="ck-rec__name">{nombre}</span>
                    <span className="ck-rec__sub">{fecha(f.fecha)}{f.ncf && f.numero ? ` · ${f.numero}` : ''}</span></span></div>
                  <Celda etiqueta="Vence"><span className="tabular-nums">{f.vence ? fecha(f.vence) : '—'}</span></Celda>
                  <Celda etiqueta="Total"><span className="tabular-nums">{money(f.total)}</span></Celda>
                  <Celda etiqueta="Saldo"><b className="font-semibold tabular-nums">{money(f.saldo)}</b></Celda>
                  <Celda etiqueta="Estado"><span className={`ck-tag${e[0] ? ` ck-tag--${e[0]}` : ''}`}>{e[1]}</span></Celda>
                  <div className="ck-fila__acts" role="cell">
                    {f.token && <a className="ck-iconbtn" href={enlace(f.token, true)} target="_blank" rel="noopener" aria-label={`Ver y descargar la factura ${nombre}`}><Icono n="download" /></a>}
                  </div>
                </div>); })}
          </Filas>}
      </section>
    </div>
  );
}
