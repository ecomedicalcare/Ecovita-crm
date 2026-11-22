import { useState } from 'react';
import type { OpcionesItems } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';

/** «Aplicar a las filas de esta página» (Ronda 12 del CRM): categoría, unidad, estatus o precio (fijar, subir o bajar un %) de una vez. */
export interface AccionMasiva { campo: 'categoria_id' | 'unidad_id' | 'estatus' | 'precio'; valor: string; modo?: 'fijar' | 'subir' | 'bajar' }

export function AplicarPagina({ op, n, aplicar }: { op: OpcionesItems; n: number; aplicar: (a: AccionMasiva) => void }) {
  const [campo, setCampo] = useState<AccionMasiva['campo']>('categoria_id'), [valor, setValor] = useState(''), [modo, setModo] = useState<'fijar' | 'subir' | 'bajar'>('fijar');
  const ok = valor !== '' && (campo !== 'precio' || Number(valor) >= 0);
  return (
    <div className="ck-card it-ma__apl">
      <b className="it-ma__apl-t"><Icono n="wand-sparkles" /> Aplicar a las {n} filas de esta página</b>
      <select className="ck-select" value={campo} onChange={(e) => { setCampo(e.target.value as AccionMasiva['campo']); setValor(''); }} aria-label="Qué cambiar">
        <option value="categoria_id">Categoría</option><option value="unidad_id">Item Unidad</option><option value="estatus">Estatus</option><option value="precio">Precio</option></select>
      {campo === 'categoria_id' && <select className="ck-select" value={valor} onChange={(e) => setValor(e.target.value)} aria-label="Categoría"><option value="">— Elegir —</option>
        {op.categorias.filter((c) => c.activo).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>}
      {campo === 'unidad_id' && <select className="ck-select" value={valor} onChange={(e) => setValor(e.target.value)} aria-label="Unidad"><option value="">— Elegir —</option>
        {op.unidades.filter((u) => u.activo).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select>}
      {campo === 'estatus' && <select className="ck-select" value={valor} onChange={(e) => setValor(e.target.value)} aria-label="Estatus"><option value="">— Elegir —</option>
        <option value="activo">Activo</option><option value="inactivo">Inactivo</option></select>}
      {campo === 'precio' && <><select className="ck-select" value={modo} onChange={(e) => setModo(e.target.value as typeof modo)} aria-label="Cómo cambiar el precio">
        <option value="fijar">Fijar en RD$</option><option value="subir">Subir un %</option><option value="bajar">Bajar un %</option></select>
        <input className="ck-input it-ma__num" type="number" min={0} step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} placeholder={modo === 'fijar' ? '0.00' : '%'} aria-label="Valor" /></>}
      <Boton variante="soft" icono="check" disabled={!ok} onClick={() => aplicar({ campo, valor, modo })}>Aplicar</Boton>
      <small className="ck-muted">Quedan marcadas y se guardan con «Guardar cambios».</small>
    </div>
  );
}
