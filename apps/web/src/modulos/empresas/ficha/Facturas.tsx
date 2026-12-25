import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FacturaEmpresa, FinanzasEmpresa } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Icono, Vacio, abrirMenu, fecha, money, nf, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { bajarAnexo } from './api-finanzas';
import { ModalFacturar } from './ModalFacturar';
import { ModalRecordatorio } from './ModalRecordatorio';
import { SECCION_TITULO } from '../clases';

const EST: Record<FacturaEmpresa['estado'], [string, string]> = {
  borrador: ['', 'Borrador'], por_cobrar: ['info', 'Por cobrar'], parcial: ['warn', 'Pago parcial'], pagada: ['ok', 'Pagada'], vencida: ['danger', 'Vencida'], anulada: ['danger', 'Anulada'],
};

/**
 * Facturas de la empresa (empresas-6, plan-empresas §7): la factura consolidada de sus jornadas, su saldo y estado, el
 * anexo por empleado, el estado de cuenta (el de Contactos) y el recordatorio de cobro por correo. El cobro, el recibo,
 * el PDF y el e-CF se hacen en la factura de Ventas, que se abre desde cada fila.
 */
export function Facturas({ id, d }: { id: number; d: FinanzasEmpresa }) {
  const nav = useNavigate(), { puede } = useAuth();
  const [facturar, setFacturar] = useState(false), [recordar, setRecordar] = useState(false);
  const saldo = d.facturas.reduce((a, f) => a + f.saldo, 0);
  const verEstado = !!d.contacto && (puede('puede_ver_facturas') || puede('puede_ver_contabilidad'));
  const anexo = async (f: FacturaEmpresa) => {
    try { await bajarAnexo(id, f.id, f.ncf || f.numero); toast('ok', 'Anexo descargado.'); } catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <section className="ck-card ck-lista" aria-label="Facturas">
      <div className="ck-lista__tools">
        <h2 className={`${SECCION_TITULO} min-w-0 flex-1 basis-56`}><Icono n="receipt-text" /> Facturas</h2>
        {verEstado && <Boton icono="file-text" onClick={() => nav(`/contactos/${d.contacto!.id}/estado`)}>Estado de cuenta</Boton>}
        {d.perm.recordar && saldo > 0.004 && <Boton icono="bell-ring" onClick={() => setRecordar(true)}>Recordar el cobro</Boton>}
        {d.perm.facturar && d.por_facturar > 0 && <Boton variante="primary" icono="receipt" onClick={() => setFacturar(true)}>Facturar ({nf(d.por_facturar)})</Boton>}
      </div>
      {!d.facturas.length ? <Vacio icono="receipt-text" titulo="Sin facturas"
          detalle={d.por_facturar ? `Hay ${nf(d.por_facturar)} ${d.por_facturar === 1 ? 'empleado atendido' : 'empleados atendidos'} en jornadas: factúralos juntos con «Facturar».`
            : 'Cuando atiendas a sus empleados en una jornada, aquí se facturan juntos.'} />
        : <Tabla etiqueta="Facturas" cols="minmax(11rem, 1.3fr) minmax(7rem, .8fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, 1fr) 5.5rem"
            cabeceras={['Factura', 'Vence', { texto: 'Total', num: true }, { texto: 'Saldo', num: true }, 'Estado']}>
            {d.facturas.map((f) => { const e = EST[f.estado], nombre = f.ncf || f.numero || 'Borrador';
              return (
                <div key={f.id} role="row" className="ck-fila">
                  <div className="ck-fila__main ck-rec" role="cell"><span className="ck-rec__t">
                    <button type="button" className="ck-rec__name ck-link text-left" onClick={() => nav(`/ventas/${f.id}`)}>{nombre}</button>
                    <span className="ck-rec__sub">{fecha(f.fecha)}{f.ncf && f.numero ? ` · ${f.numero}` : ''}{f.empleados ? ` · ${nf(f.empleados)} ${f.empleados === 1 ? 'empleado' : 'empleados'}` : ''}</span></span></div>
                  <Celda etiqueta="Vence"><span className="tabular-nums">{f.vence ? fecha(f.vence) : '—'}</span></Celda>
                  <Celda etiqueta="Total" num><span className="tabular-nums">{money(f.total)}</span></Celda>
                  <Celda etiqueta="Saldo" num><b className="font-semibold tabular-nums">{f.estado === 'borrador' || f.estado === 'anulada' ? '—' : money(f.saldo)}</b></Celda>
                  <Celda etiqueta="Estado"><span className={`ck-tag${e[0] ? ` ck-tag--${e[0]}` : ''}`}>{e[1]}</span></Celda>
                  <div className="ck-fila__acts" role="cell">
                    <BotonIcono icono="eye" etiqueta={`Abrir la factura ${nombre}`} onClick={() => nav(`/ventas/${f.id}`)} />
                    <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                      { ico: 'file-text', txt: f.estado === 'borrador' ? 'Revisar y emitir' : 'Abrir (PDF, enviar, recibos)', fn: () => nav(`/ventas/${f.id}`) },
                      f.saldo > 0.004 && { ico: 'hand-coins', txt: 'Cobrar en Ventas', fn: () => nav(`/ventas/${f.id}`) },
                      f.empleados > 0 && { ico: 'file-spreadsheet', txt: 'Anexo por empleado (Excel)', fn: () => void anexo(f) },
                    ])} />
                  </div>
                </div>); })}
          </Tabla>}
      <ModalFacturar empresa={id} d={d} abierto={facturar} onCerrar={() => setFacturar(false)} />
      <ModalRecordatorio empresa={id} d={d} abierto={recordar} onCerrar={() => setRecordar(false)} />
    </section>
  );
}
