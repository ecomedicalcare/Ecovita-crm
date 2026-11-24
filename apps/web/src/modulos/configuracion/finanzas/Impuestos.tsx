import { useState } from 'react';
import { TIPOS_IMPUESTO, type Impuesto } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Tarjeta } from '../empresa/piezas';
import * as api from '../api';
import { FormImpuesto } from './FormImpuesto';
import './finanzas.css';

/**
 * Finanzas › Impuestos (fin-1, docs/plan-finanzas.md): ITBIS, propina, ISC y retenciones con su tasa, a qué aplican y los
 * predeterminados de ventas y de compras (los que propondrán Ventas y Compras). Activar / desactivar, editar y eliminar
 * (borrado lógico); un predeterminado no se puede desactivar ni eliminar sin elegir otro.
 */
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)} %`;
const APLICA: Record<string, string> = { ventas: 'Ventas', compras: 'Compras', ambos: 'Ventas y compras' };

export function Impuestos() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_IMPUESTOS, api.impuestos, { mantener: true });
  const [form, setForm] = useState<Partial<Impuesto> | null>(null), [ocupado, setOcupado] = useState(0);
  const accion = async (x: Impuesto, a: string, valor?: boolean) => {
    if (a === 'eliminar' && !(await confirmar({ title: `¿Eliminar «${x.nombre}»?`, text: 'Deja de ofrecerse en ventas y compras.', icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) return;
    setOcupado(x.id);
    try { toast('ok', (await api.accionImpuesto(x.id, a, valor)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(0); }
  };
  if (error) return <p className="cfg-hub-res is-mal"><Icono n="circle-x" /><span>{error}</span></p>;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const lista = d.impuestos, pv = lista.find((x) => x.predeterminado_ventas), pc = lista.find((x) => x.predeterminado_compras);
  const grupo = (titulo: string, desc: string, icono: string, filas: Impuesto[], id: string) => (
    <Tarjeta id={id} icono={icono} tinte={id === 'cfgImpRet' ? 'amber' : 'teal'} titulo={titulo} desc={desc}>
      {!filas.length ? <p className="cfg-hint">No hay ninguno todavía.</p> : <div className="ck-filas-cont"><div className="ck-filas is-sinchk cfg-imp-filas" role="table" aria-label={titulo}>
        <div className="ck-fila is-cab" role="row"><span role="columnheader">Impuesto</span><span role="columnheader">Tasa</span><span role="columnheader">Aplica a</span><span role="columnheader">Activo</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
        {filas.map((x, i) => (
          <div key={x.id} role="row" className={`ck-fila${x.activo ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12) }}>
            <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={TIPOS_IMPUESTO.find(([k]) => k === x.tipo)?.[2] ?? 'percent'} /></span>
              <div className="ck-rec__t"><b className="ck-rec__name">{x.nombre}</b><span className="ck-rec__sub"><span className="ck-code">{x.codigo}</span>
                {x.predeterminado_ventas && <span className="ck-tag ck-tag--ok">Predeterminado en ventas</span>}{x.predeterminado_compras && <span className="ck-tag ck-tag--info">Predeterminado en compras</span>}
                {x.nota && <small>{x.nota}</small>}</span></div></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Tasa</span><b className="cfg-imp-tasa">{pct(x.tasa)}</b><small>RD$ 1,000 → {(x.tasa * 10).toLocaleString('es-DO', { minimumFractionDigits: 2 })}</small></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Aplica a</span><b>{APLICA[x.aplica_a]}</b></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Activo</span><Interruptor checked={x.activo} disabled={ocupado === x.id} aria-label={`Activo: ${x.nombre}`} onChange={(e) => void accion(x, 'activo', e.target.checked)} /></div>
            <div className="ck-fila__acts">
              {x.aplica_a !== 'compras' && !x.tipo.startsWith('ret_') && <BotonIcono icono="shopping-cart" etiqueta="Predeterminado en ventas" disabled={x.predeterminado_ventas || !x.activo} onClick={() => void accion(x, 'pred_ventas')} />}
              {x.aplica_a !== 'ventas' && <BotonIcono icono="truck" etiqueta="Predeterminado en compras" disabled={x.predeterminado_compras || !x.activo} onClick={() => void accion(x, 'pred_compras')} />}
              <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setForm(x)} />
              <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" disabled={x.predeterminado_ventas || x.predeterminado_compras} onClick={() => void accion(x, 'eliminar')} />
            </div>
          </div>))}
      </div></div>}
    </Tarjeta>
  );
  return <>
    <section className="cfg-hero" aria-label="De un vistazo">
      <div className="cfg-hero__main"><span className="cfg-hero__logo"><Icono n="percent" /></span><div><small>Impuestos</small><b>{lista.filter((x) => x.activo).length} activos</b><span>de {lista.length} en el catálogo</span></div></div>
      <div><small>Predeterminado en ventas</small><b>{pv ? `${pv.nombre}` : 'Sin elegir'}</b><span>{pv ? pct(pv.tasa) : 'Elige uno abajo'}</span></div>
      <div><small>Predeterminado en compras</small><b>{pc ? `${pc.nombre}` : 'Sin elegir'}</b><span>{pc ? pct(pc.tasa) : 'Elige uno abajo'}</span></div>
    </section>
    <div className="cfg-imp-barra"><span className="cfg-hint"><Icono n="info" /> Los servicios de salud están exentos de ITBIS: por eso «Exento» es el predeterminado de ventas.</span>
      <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Nuevo impuesto</Boton></div>
    {grupo('Impuestos', 'ITBIS, propina legal, ISC y otros que se suman a la factura', 'receipt', lista.filter((x) => !x.tipo.startsWith('ret_')), 'cfgImpVen')}
    {grupo('Retenciones', 'Lo que la clínica retiene al pagar (ITBIS e ISR); se declaran en el IR-17', 'arrow-down-to-line', lista.filter((x) => x.tipo.startsWith('ret_')), 'cfgImpRet')}
    <FormImpuesto inicial={form} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />
  </>;
}
