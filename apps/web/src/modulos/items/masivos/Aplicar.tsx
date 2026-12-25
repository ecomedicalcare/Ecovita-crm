import { useState } from 'react';
import type { OpcionesItems } from '@ecovita/shared';
import { Boton, Campo, Icono, Seleccion, Tarjeta } from '@/kit';

/** «Aplicar a las filas de esta página»: categoría, unidad, estatus o precio (fijar, subir o bajar un %) de una vez. */
export interface AccionMasiva { campo: 'categoria_id' | 'unidad_id' | 'estatus' | 'precio'; valor: string; modo?: 'fijar' | 'subir' | 'bajar' }

export function AplicarPagina({ op, n, aplicar }: { op: OpcionesItems; n: number; aplicar: (a: AccionMasiva) => void }) {
  const [campo, setCampo] = useState<AccionMasiva['campo']>('categoria_id'), [valor, setValor] = useState(''), [modo, setModo] = useState<'fijar' | 'subir' | 'bajar'>('fijar');
  const ok = valor !== '' && (campo !== 'precio' || Number(valor) >= 0);
  const S = 'min-w-0 flex-1 basis-48 sm:flex-none';
  const elegir = (xs: { valor: string; etiqueta: string }[]) => [{ valor: '', etiqueta: 'Elegir' }, ...xs];
  return (
    <Tarjeta libre clase="flex flex-wrap items-center gap-2 p-4">
      <b className="mr-1 inline-flex max-sm:basis-full items-center gap-2 text-sm [&>svg]:size-4 [&>svg]:text-primary"><Icono n="wand-sparkles" /> Aplicar a las {n} filas de esta página</b>
      <Seleccion className={S} aria-label="Qué cambiar" valor={campo} onCambiar={(v) => { setCampo(v as AccionMasiva['campo']); setValor(''); }}
        opciones={[{ valor: 'categoria_id', etiqueta: 'Categoría' }, { valor: 'unidad_id', etiqueta: 'Unidad' }, { valor: 'estatus', etiqueta: 'Estatus' }, { valor: 'precio', etiqueta: 'Precio' }]} />
      {campo === 'categoria_id' && <Seleccion className={S} aria-label="Categoría" valor={valor} onCambiar={setValor} opciones={elegir(op.categorias.filter((c) => c.activo).map((c) => ({ valor: String(c.id), etiqueta: c.nombre })))} />}
      {campo === 'unidad_id' && <Seleccion className={S} aria-label="Unidad" valor={valor} onCambiar={setValor} opciones={elegir(op.unidades.filter((u) => u.activo).map((u) => ({ valor: String(u.id), etiqueta: u.nombre })))} />}
      {campo === 'estatus' && <Seleccion className={S} aria-label="Estatus" valor={valor} onCambiar={setValor} opciones={elegir([{ valor: 'activo', etiqueta: 'Activo' }, { valor: 'inactivo', etiqueta: 'Inactivo' }])} />}
      {campo === 'precio' && <><Seleccion className={S} aria-label="Cómo cambiar el precio" valor={modo} onCambiar={(v) => setModo(v as typeof modo)}
        opciones={[{ valor: 'fijar', etiqueta: 'Fijar en RD$' }, { valor: 'subir', etiqueta: 'Subir un %' }, { valor: 'bajar', etiqueta: 'Bajar un %' }]} />
        <Campo className="min-w-0 flex-1 basis-28 sm:flex-none" claseEntrada="text-right" type="number" inputMode="decimal" min={0} step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} placeholder={modo === 'fijar' ? '0.00' : '%'} aria-label="Valor" /></>}
      <Boton variante="soft" icono="check" disabled={!ok} onClick={() => aplicar({ campo, valor, modo })}>Aplicar</Boton>
      <small className="text-xs text-muted-foreground">Quedan marcadas y se guardan con «Guardar cambios».</small>
    </Tarjeta>
  );
}
