import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CotizacionEmpresa, TarifaFila } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Icono, Vacio, abrirMenu, confirmar, fecha, money, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveFinanzas, enlaceCotizacion, finanzas, quitarTarifa } from './api-finanzas';
import { Dinero } from './Dinero';
import { Facturas } from './Facturas';
import { ModalCotizar } from './ModalCotizar';
import { ModalTarifa } from './ModalTarifa';
import { SECCION_TITULO } from '../clases';

const EST: Record<CotizacionEmpresa['estado'], [string, string]> = {
  abierta: ['info', 'Abierta'], aceptada: ['ok', 'Aceptada'], facturada: ['ok', 'Facturada'], vencida: ['warn', 'Vencida'], anulada: ['danger', 'Anulada'],
};

/**
 * Pestaña Finanzas de la empresa (empresas-5 y 6, plan-empresas §7): los indicadores de dinero, sus facturas (consolidada,
 * anexo, cobro en Ventas, estado de cuenta y recordatorio), el tarifario (precio pactado por servicio, tipo de examen y
 * volumen) y sus cotizaciones de Ventas con su estado y la aceptación del cliente por el enlace.
 */
export function Finanzas({ id }: { id: number }) {
  const nav = useNavigate();
  const { datos: d, error } = useConsulta(claveFinanzas(id), () => finanzas(id));
  const [tarifa, setTarifa] = useState<TarifaFila | null | 'nueva'>(null);
  const [cotizar, setCotizar] = useState(false);
  if (error) return <Vacio error icono="circle-x" titulo="No se pudo cargar el tarifario" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const quitar = async (t: TarifaFila) => {
    if (!(await confirmar({ title: `¿Quitar el precio de ${t.servicio}?`, text: 'Las cotizaciones ya hechas no cambian.', icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', (await quitarTarifa(id, t.id)).msg); } catch (x) { toast('error', (x as Error).message); }
  };
  const copiar = async (c: CotizacionEmpresa) => {
    try { await navigator.clipboard.writeText(enlaceCotizacion(c.token)); toast('ok', 'Enlace copiado: el cliente la ve y la acepta ahí.'); } catch { toast('error', 'No se pudo copiar el enlace.'); }
  };
  return (
    <>
      <Dinero d={d} />
      <Facturas id={id} d={d} />
      <section className="ck-card ck-lista" aria-label="Tarifario">
        <div className="ck-lista__tools">
          <h2 className={`${SECCION_TITULO} min-w-0 flex-1 basis-56`}><Icono n="tags" /> Tarifario</h2>
          {d.perm.tarifario && <Boton icono="plus" onClick={() => setTarifa('nueva')}>Agregar precio</Boton>}
          {d.perm.cotizar && d.tarifas.length > 0 && <Boton variante="primary" icono="file-pen-line" onClick={() => setCotizar(true)}>Nueva cotización</Boton>}
        </div>
        {!d.tarifas.length ? <Vacio icono="tags" titulo="Sin precios pactados" detalle="Agrega los servicios que le haces a esta empresa con su precio; de aquí salen las cotizaciones."
            extra={d.perm.tarifario ? <Boton variante="primary" tamano="sm" icono="plus" onClick={() => setTarifa('nueva')}>Agregar precio</Boton> : undefined} />
          : <Tabla etiqueta="Tarifario" acciones={d.perm.tarifario} cols={`minmax(14rem, 2fr) minmax(8rem, 1fr) minmax(7rem, .8fr) minmax(8rem, .9fr)${d.perm.tarifario ? ' 5.5rem' : ''}`}
              cabeceras={['Servicio', 'Tipo de examen', 'Desde', { texto: 'Precio', num: true }]}>
              {d.tarifas.map((t) => (
                <div key={t.id} role="row" className="ck-fila">
                  <div className="ck-fila__main ck-rec" role="cell"><span className="ck-rec__t"><b className="ck-rec__name">{t.servicio}</b>{t.notas && <span className="ck-rec__sub">{t.notas}</span>}</span></div>
                  <Celda etiqueta="Tipo de examen">{t.tipo_nombre || 'Todos'}</Celda>
                  <Celda etiqueta="Desde"><span className="tabular-nums">{nf(t.desde)} {t.desde === 1 ? 'empleado' : 'empleados'}</span></Celda>
                  <Celda etiqueta="Precio" num><b className="font-semibold tabular-nums">{money(t.precio)}</b>
                    {t.precio_catalogo > t.precio && <small className="tabular-nums">Catálogo {money(t.precio_catalogo)}</small>}</Celda>
                  {d.perm.tarifario && <div className="ck-fila__acts" role="cell">
                    <BotonIcono icono="pencil" etiqueta={`Cambiar el precio de ${t.servicio}`} onClick={() => setTarifa(t)} />
                    <BotonIcono icono="trash-2" etiqueta={`Quitar el precio de ${t.servicio}`} onClick={() => void quitar(t)} />
                  </div>}
                </div>))}
            </Tabla>}
      </section>
      <section className="ck-card ck-lista" aria-label="Cotizaciones">
        <div className="ck-lista__tools"><h2 className={`${SECCION_TITULO} min-w-0 flex-1`}><Icono n="file-text" /> Cotizaciones</h2></div>
        {!d.cotizaciones.length ? <Vacio icono="file-text" titulo="Sin cotizaciones" detalle={d.tarifas.length ? 'Crea una con «Nueva cotización».' : 'Primero agrega precios al tarifario.'} />
          : <Tabla etiqueta="Cotizaciones" cols="minmax(10rem, 1.2fr) minmax(8rem, 1fr) minmax(8rem, .9fr) minmax(10rem, 1.3fr) 5.5rem" cabeceras={['Cotización', 'Válida hasta', { texto: 'Total', num: true }, 'Estado']}>
              {d.cotizaciones.map((c) => { const e = EST[c.estado];
                return (
                  <div key={c.id} role="row" className="ck-fila">
                    <div className="ck-fila__main ck-rec" role="cell"><span className="ck-rec__t">
                      <button type="button" className="ck-rec__name ck-link text-left" onClick={() => nav(`/ventas/${c.id}`)}>{c.numero || `#${c.id}`}</button>
                      <span className="ck-rec__sub">{fecha(c.fecha)} · {nf(c.lineas)} {c.lineas === 1 ? 'servicio' : 'servicios'}</span></span></div>
                    <Celda etiqueta="Válida hasta"><span className="tabular-nums">{c.vence ? fecha(c.vence) : '—'}</span></Celda>
                    <Celda etiqueta="Total" num><b className="font-semibold tabular-nums">{money(c.total)}</b></Celda>
                    <Celda etiqueta="Estado"><span className={`ck-tag ck-tag--${e[0]}`}>{e[1]}</span>
                      {c.aceptada_en && <small>{c.aceptada_nombre} · {fecha(c.aceptada_en)}</small>}</Celda>
                    <div className="ck-fila__acts" role="cell">
                      <BotonIcono icono="eye" etiqueta={`Abrir la cotización ${c.numero}`} onClick={() => nav(`/ventas/${c.id}`)} />
                      <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                        { ico: 'file-text', txt: 'Abrir (PDF, enviar, facturar)', fn: () => nav(`/ventas/${c.id}`) },
                        !!c.token && c.estado !== 'anulada' && { ico: 'link', txt: 'Copiar el enlace para aceptarla', fn: () => void copiar(c) },
                      ])} />
                    </div>
                  </div>); })}
            </Tabla>}
      </section>
      <ModalTarifa empresa={id} tarifa={tarifa === 'nueva' ? null : tarifa} tipos={d.tipos} abierto={!!tarifa} onCerrar={() => setTarifa(null)} />
      <ModalCotizar empresa={id} tarifas={d.tarifas} empleados={d.empleados} abierto={cotizar} onCerrar={() => setCotizar(false)} />
    </>
  );
}
