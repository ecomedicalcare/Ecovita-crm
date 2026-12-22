import { calcularLinea, type LineaVenta } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, Icono } from '@/kit';
import * as api from '../api';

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
  return (
    <section className="ck-card ck-sec vt-sec" aria-label="Servicios y productos">
      <h2><Icono n="list" /> Servicios y productos</h2>
      <div className="vt-lineas" role="list">
        <div className="vt-linea is-cab" aria-hidden="true"><span>Descripción</span><span>Cant.</span><span>Precio</span><span>Desc. %</span><span>Impuesto</span><span className="vt-linea__tot">Total</span><span /></div>
        {lineas.map((l, i) => (
          <div key={i} className="vt-linea" role="listitem">
            <Autocompletar<api.ItemCat> className="ck-input" placeholder="Buscar en el catálogo o escribir" aria-label={`Descripción de la línea ${i + 1}`} texto={l.descripcion}
              onTexto={(s) => poner(i, { descripcion: s, item_id: null, cita: false, medico_id: null })} buscar={(q) => api.catalogo(q).then((r) => r.items)} maxLength={300}
              pintar={(it) => <div className="ck-ac__t"><b>{it.nombre}</b><small>{[it.codigo, api.dinero(it.precio, moneda), it.itbis ? `ITBIS ${it.itbis}%` : 'Exento'].filter(Boolean).join(' · ')}</small></div>}
              elegir={(it) => it && poner(i, deItem(it))} />
            <label><span className="vt-linea__lbl">Cantidad</span><input className="ck-input" type="number" min="0.01" step="any" value={l.cantidad || ''} aria-label={`Cantidad de la línea ${i + 1}`}
              onChange={(e) => poner(i, { cantidad: n(e.target.value) })} /></label>
            <label><span className="vt-linea__lbl">Precio</span><input className="ck-input" type="number" min="0" step="0.01" value={l.precio || ''} placeholder="0.00" aria-label={`Precio de la línea ${i + 1}`}
              onChange={(e) => poner(i, { precio: n(e.target.value) })} /></label>
            <label><span className="vt-linea__lbl">Descuento %</span><input className="ck-input" type="number" min="0" max="100" step="any" value={l.descuento_pct || ''} placeholder="0" aria-label={`Descuento de la línea ${i + 1}`}
              onChange={(e) => poner(i, { descuento_pct: Math.min(100, Math.max(0, n(e.target.value))) })} /></label>
            <label><span className="vt-linea__lbl">Impuesto</span><select className="ck-select" aria-label={`Impuesto de la línea ${i + 1}`} value={l.impuesto_id ?? (l.impuesto_tasa ? `t${l.impuesto_tasa}` : '')}
              onChange={(e) => { const x = impuestos.find((m) => String(m.id) === e.target.value); poner(i, { impuesto_id: x?.id ?? null, impuesto_tasa: x?.tasa ?? 0 }); }}>
              <option value="">Exento (0%)</option>
              {!l.impuesto_id && l.impuesto_tasa > 0 && <option value={`t${l.impuesto_tasa}`}>{l.impuesto_tasa}%</option>}
              {impuestos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>
            <span className="vt-linea__tot"><span className="vt-linea__lbl">Total</span>{api.dinero(calcularLinea(l).total, moneda)}</span>
            <BotonIcono icono="trash-2" tono="danger" etiqueta={`Quitar la línea ${i + 1}`} disabled={lineas.length === 1} onClick={() => onCambiar(lineas.filter((_, k) => k !== i))} />
            {l.cita && medicos.length > 0 && <div className="vt-linea__cita">
              <label><span className="vt-linea__lbl is-ver">Médico del estudio</span><select className="ck-select" aria-label={`Médico del estudio de la línea ${i + 1}`} value={l.medico_id ?? ''}
                onChange={(e) => poner(i, { medico_id: Number(e.target.value) || null })}><option value="">Elegir médico…</option>{medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>
              <small className="ck-hint"><Icono n="calendar-check" /> {conPaciente ? 'Al emitir se crea su cita en la Agenda, completada, con este médico.' : 'Sin paciente no se crea cita: solo cuenta en la producción del médico.'}</small>
            </div>}
          </div>))}
      </div>
      <Boton variante="ghost" icono="plus" className="vt-mas" disabled={lineas.length >= 100} onClick={() => onCambiar([...lineas, lineaVacia(impuestos)])}>Agregar línea</Boton>
    </section>
  );
}
