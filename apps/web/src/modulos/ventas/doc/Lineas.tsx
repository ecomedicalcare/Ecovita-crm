import { calcularLinea, type LineaVenta } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, CajaBusqueda, Icono, Seleccion, Tarjeta } from '@/kit';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { NombreCompleto } from '@/components/ecognia/NombreCompleto';
import { SUB, TITULO } from '../clases';

/** Una línea: tarjeta de dos columnas cuando el documento es angosto; en fila, con columnas fijas, cuando cabe (vtdoc). */
/** items-start en escritorio: el nombre completo debajo de la descripción no baja los demás campos de la fila. */
const LINEA = 'grid grid-cols-2 items-center gap-2 @4xl/vtdoc:grid-cols-vt-linea @4xl/vtdoc:items-start';
/** Rótulo de cada campo de la línea: solo se ve cuando la línea es tarjeta (en fila lo dice la cabecera). */
const ROT = 'text-2xs text-muted-foreground @4xl/vtdoc:hidden';
/** Cifras de la línea a la derecha, con ancho fijo. */
const NUM = 'text-right tabular-nums';

/**
 * Líneas de la factura: cada una se busca en el catálogo de Ítems (trae precio e ITBIS) o se escribe a mano; cantidad,
 * precio, descuento % e impuesto se editan en la fila y el total de la línea se ve al instante (mismo cálculo que la API).
 */
type Imp = api.Catalogo['impuestos'][number];
export const lineaVacia = (imps: Imp[]): LineaVenta => {
  const p = imps.find((x) => x.pred);
  return { item_id: null, descripcion: '', cantidad: 1, precio: 0, descuento_pct: 0, impuesto_id: p?.id ?? null, impuesto_tasa: p?.tasa ?? 0 };
};

/** La línea de un ítem del catálogo (precio, ITBIS y si se agenda). */
export const lineaDeItem = (it: api.ItemCat, imps: Imp[], medicos: { id: number }[] = []): Partial<LineaVenta> => {
  const imp = imps.find((x) => x.tasa === it.itbis);
  return { item_id: it.id, descripcion: it.nombre, precio: it.precio, impuesto_id: imp?.id ?? null, impuesto_tasa: it.itbis, cita: !!it.cita, medico_id: it.cita ? (medicos.length === 1 ? medicos[0]!.id : null) : null };
};

/**
 * ag-4 (camino A): una línea de un ítem que «se agenda» pide el médico del estudio. Con un paciente (o el «paciente atendido»
 * de una empresa), al emitir se crea su cita en la Agenda con ese médico; sin paciente, solo cuenta para su producción.
 */
export function Lineas({ lineas, onCambiar, impuestos, moneda, medicos = [], conPaciente = false }: { lineas: LineaVenta[]; onCambiar: (l: LineaVenta[]) => void; impuestos: Imp[];
  moneda: string; medicos?: { id: number; nombre: string }[]; conPaciente?: boolean }) {
  const poner = (i: number, c: Partial<LineaVenta>) => onCambiar(lineas.map((l, k) => (k === i ? { ...l, ...c } : l)));
  const deItem = (it: api.ItemCat) => lineaDeItem(it, impuestos, medicos);
  const n = (v: string) => (v === '' ? 0 : Number(v));
  const opcImp = (l: LineaVenta) => [{ valor: '', etiqueta: 'Exento (0%)' }, ...(!l.impuesto_id && l.impuesto_tasa > 0 ? [{ valor: `t${l.impuesto_tasa}`, etiqueta: `${l.impuesto_tasa}%` }] : []),
    ...impuestos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))];
  return (
    <Tarjeta aria-label="Servicios y productos" clase="gap-4">
      <h2 className={TITULO}><Icono n="list" /> Servicios y productos</h2>
      <div className="grid gap-2" role="list">
        <div className={cn(LINEA, 'hidden text-2xs font-bold tracking-wide text-muted-foreground uppercase @4xl/vtdoc:grid')} aria-hidden="true"><span>Descripción</span><span>Cant.</span><span>Precio</span><span>Desc. %</span><span>Impuesto</span><span className="text-right">Total</span><span /></div>
        {lineas.map((l, i) => (
          <div key={i} className={cn(LINEA, 'rounded-md border border-border p-2 @4xl/vtdoc:rounded-none @4xl/vtdoc:border-0 @4xl/vtdoc:p-0')} role="listitem">
            <NombreCompleto texto={l.descripcion} className="col-span-2 self-start @4xl/vtdoc:col-span-1">
            <CajaBusqueda>
              <Autocompletar<api.ItemCat> placeholder="Buscar en el catálogo o escribir" aria-label={`Descripción de la línea ${i + 1}`} texto={l.descripcion}
                onTexto={(s) => poner(i, { descripcion: s, item_id: null, cita: false, medico_id: null })} buscar={(q) => api.catalogo(q).then((r) => r.items)} maxLength={300}
                pintar={(it) => <div className="flex min-w-0 flex-1 flex-col"><b className="truncate">{it.nombre}</b><small className={SUB}>{[it.codigo, api.dinero(it.precio, moneda), it.itbis ? `ITBIS ${it.itbis}%` : 'Exento'].filter(Boolean).join(' · ')}</small></div>}
                elegir={(it) => it && poner(i, deItem(it))} />
            </CajaBusqueda>
            </NombreCompleto>
            <label className="grid min-w-0 gap-1"><span className={ROT}>Cantidad</span><Input className={NUM} type="number" min="0.01" step="any" value={l.cantidad || ''} aria-label={`Cantidad de la línea ${i + 1}`}
              onChange={(e) => poner(i, { cantidad: n(e.target.value) })} /></label>
            <label className="grid min-w-0 gap-1"><span className={ROT}>Precio</span><Input className={NUM} type="number" min="0" step="0.01" value={l.precio || ''} placeholder="0.00" aria-label={`Precio de la línea ${i + 1}`}
              onChange={(e) => poner(i, { precio: n(e.target.value) })} /></label>
            <label className="grid min-w-0 gap-1"><span className={ROT}>Descuento %</span><Input className={NUM} type="number" min="0" max="100" step="any" value={l.descuento_pct || ''} placeholder="0" aria-label={`Descuento de la línea ${i + 1}`}
              onChange={(e) => poner(i, { descuento_pct: Math.min(100, Math.max(0, n(e.target.value))) })} /></label>
            <div className="grid min-w-0 gap-1"><span className={ROT} aria-hidden="true">Impuesto</span><Seleccion aria-label={`Impuesto de la línea ${i + 1}`} valor={l.impuesto_id ? String(l.impuesto_id) : l.impuesto_tasa ? `t${l.impuesto_tasa}` : ''}
              opciones={opcImp(l)} onCambiar={(v) => { const x = impuestos.find((m) => String(m.id) === v); poner(i, { impuesto_id: x?.id ?? null, impuesto_tasa: x?.tasa ?? 0 }); }} /></div>
            <span className="grid font-bold tabular-nums @4xl/vtdoc:h-9 @4xl/vtdoc:content-center @4xl/vtdoc:text-right pointer-coarse:@4xl/vtdoc:h-12"><span className={ROT}>Total</span>{api.dinero(calcularLinea(l).total, moneda)}</span>
            <BotonIcono icono="trash-2" tono="danger" etiqueta={`Quitar la línea ${i + 1}`} disabled={lineas.length === 1} onClick={() => onCambiar(lineas.filter((_, k) => k !== i))} />
            {l.cita && medicos.length > 0 && <div className="col-span-full flex flex-wrap items-end gap-x-4 gap-y-2">
              <Seleccion className="min-w-0 flex-1 basis-64" etiqueta="Médico del estudio" placeholder="Elegir médico…" valor={l.medico_id ? String(l.medico_id) : ''}
                opciones={medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))} onCambiar={(v) => poner(i, { medico_id: Number(v) || null })} />
              <small className={cn(SUB, 'flex flex-1 basis-56 items-center gap-1')}><Icono n="calendar-check" /> {conPaciente ? 'Al emitir se crea su cita en la Agenda, completada, con este médico.' : 'Sin paciente no se crea cita: solo cuenta en la producción del médico.'}</small>
            </div>}
          </div>))}
      </div>
      <Boton variante="ghost" icono="plus" className="self-start" disabled={lineas.length >= 100} onClick={() => onCambiar([...lineas, lineaVacia(impuestos)])}>Agregar línea</Boton>
    </Tarjeta>
  );
}
