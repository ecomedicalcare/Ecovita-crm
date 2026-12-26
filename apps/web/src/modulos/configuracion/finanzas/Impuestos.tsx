import { useState } from 'react';
import { TIPOS_IMPUESTO, type Impuesto } from '@ecovita/shared';
import { Boton, BotonIcono, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Icono, Interruptor, Tabla, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { Tarjeta } from '../empresa/piezas';
import * as api from '../api';
import { FormImpuesto } from './FormImpuesto';
import { AYUDA, CELDA, CELDA_PRINCIPAL, ICONO_FILA, LOGO_CELDA, RES_MAL, VISTAZO } from '../clases';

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
    // Apagar se pide confirmar: guarda al instante y deja de ofrecerse (BTN-03)
    if (a === 'activo' && valor === false && !(await confirmar({ title: `¿Desactivar «${x.nombre}»?`, text: 'Deja de ofrecerse en ventas y compras hasta que lo actives otra vez.', icon: 'warning', confirmButtonText: 'Desactivar' })).isConfirmed) return;
    if (a === 'eliminar' && !(await confirmar({ title: `¿Eliminar «${x.nombre}»?`, text: 'Deja de ofrecerse en ventas y compras.', icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) return;
    setOcupado(x.id);
    try { toast('ok', (await api.accionImpuesto(x.id, a, valor)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(0); }
  };
  if (error) return <p className={RES_MAL}><Icono n="circle-x" /><span>{error}</span></p>;
  if (!d) return <Cargando />;
  const lista = d.impuestos, pv = lista.find((x) => x.predeterminado_ventas), pc = lista.find((x) => x.predeterminado_compras);
  const grupo = (titulo: string, desc: string, icono: string, filas: Impuesto[], id: string) => (
    <Tarjeta id={id} icono={icono} tinte={id === 'cfgImpRet' ? 'amber' : 'teal'} titulo={titulo} desc={desc}>
      {!filas.length ? <p className={AYUDA}>No hay ninguno todavía.</p> : <Tabla etiqueta={titulo} cols="minmax(15rem, 2.4fr) minmax(7rem, .9fr) minmax(8rem, 1fr) minmax(5rem, .6fr) 9.5rem"
        cabeceras={['Impuesto', 'Tasa', 'Aplica a', 'Activo']}>
        {filas.map((x) => (
          <Fila key={x.id} clase={cn(!x.activo && 'opacity-60')}>
            <CeldaPrincipal inicio={<span className={ICONO_FILA}><Icono n={TIPOS_IMPUESTO.find(([k]) => k === x.tipo)?.[2] ?? 'percent'} /></span>} nombre={x.nombre}
              detalle={<span className="flex flex-wrap items-center gap-1"><Codigo>{x.codigo}</Codigo>
                {x.predeterminado_ventas && <Insignia tono="ok">Predeterminado en ventas</Insignia>}{x.predeterminado_compras && <Insignia tono="info">Predeterminado en compras</Insignia>}
                {x.nota && <small className="text-xs text-muted-foreground">{x.nota}</small>}</span>} />
            <Celda etiqueta="Tasa"><b className="text-base tabular-nums">{pct(x.tasa)}</b><small className="text-xs text-muted-foreground">RD$ 1,000 → RD$ {(x.tasa * 10).toLocaleString('es-DO', { minimumFractionDigits: 2 })}</small></Celda>
            <Celda etiqueta="Aplica a"><b>{APLICA[x.aplica_a]}</b></Celda>
            <Celda etiqueta="Activo"><Interruptor checked={x.activo} disabled={ocupado === x.id} aria-label={`Activo: ${x.nombre}`} onChange={(e) => void accion(x, 'activo', e.target.checked)} /></Celda>
            <CeldaAcciones>
              {x.aplica_a !== 'compras' && !x.tipo.startsWith('ret_') && <BotonIcono icono="shopping-cart" etiqueta="Predeterminado en ventas" disabled={x.predeterminado_ventas || !x.activo} onClick={() => void accion(x, 'pred_ventas')} />}
              {x.aplica_a !== 'ventas' && <BotonIcono icono="truck" etiqueta="Predeterminado en compras" disabled={x.predeterminado_compras || !x.activo} onClick={() => void accion(x, 'pred_compras')} />}
              <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setForm(x)} />
              <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" disabled={x.predeterminado_ventas || x.predeterminado_compras} onClick={() => void accion(x, 'eliminar')} />
            </CeldaAcciones>
          </Fila>))}
      </Tabla>}
    </Tarjeta>
  );
  return <>
    <section className={VISTAZO} aria-label="De un vistazo">
      <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="percent" /></span><div><small>Impuestos</small><b>{lista.filter((x) => x.activo).length} activos</b><span>de {lista.length} en el catálogo</span></div></div>
      <div className={CELDA}><small>Predeterminado en ventas</small><b>{pv ? `${pv.nombre}` : 'Sin elegir'}</b><span>{pv ? pct(pv.tasa) : 'Elige uno abajo'}</span></div>
      <div className={CELDA}><small>Predeterminado en compras</small><b>{pc ? `${pc.nombre}` : 'Sin elegir'}</b><span>{pc ? pct(pc.tasa) : 'Elige uno abajo'}</span></div>
    </section>
    <div className="flex flex-wrap items-center justify-between gap-2"><span className={cn(AYUDA, 'flex items-center gap-1.5')}><Icono n="info" /> Los servicios de salud están exentos de ITBIS: por eso «Exento» es el predeterminado de ventas.</span>
      <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Nuevo impuesto</Boton></div>
    {grupo('Impuestos', 'ITBIS, propina legal, ISC y otros que se suman a la factura', 'receipt', lista.filter((x) => !x.tipo.startsWith('ret_')), 'cfgImpVen')}
    {grupo('Retenciones', 'Lo que la clínica retiene al pagar (ITBIS e ISR); se declaran en el IR-17', 'arrow-down-to-line', lista.filter((x) => x.tipo.startsWith('ret_')), 'cfgImpRet')}
    <FormImpuesto inicial={form} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />
  </>;
}
