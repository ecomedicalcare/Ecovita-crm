import { useEffect, useState } from 'react';
import { ORDENES_ITEM, type OpcionesItems, type PrefsItems } from '@ecovita/shared';
import { Alternar, BotonAvance, Campo, Interruptor, Rotulo, Seleccion, toast } from '@/kit';
import { enviar } from '../api';
import { err } from '../util';

/** Preferencias del catálogo (Configuraciones › Ítems): cómo abre la lista, con qué valores empieza un ítem nuevo y el arrastre. */
export function PrefsClasif({ op, puede }: { op: OpcionesItems; puede: boolean }) {
  const [p, setP] = useState<PrefsItems>(op.prefs);
  useEffect(() => setP(op.prefs), [op.prefs]);
  const nv = (c: Partial<PrefsItems['nuevo']>) => setP({ ...p, nuevo: { ...p.nuevo, ...c } });
  const guardar = async () => { try { const r = await enviar<{ msg: string }>('guardar_prefs', { ...p }); toast('ok', r.msg); } catch (x) { toast('error', err(x)); throw x; } };
  const H = 'm-0 mt-2 text-sm font-bold';
  const deUno = (v: string) => Number(v) || 0;
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0" disabled={!puede}>
      {!puede && <p className="m-0 text-sm text-muted-foreground">Necesitas el permiso de Configuraciones › Ítems para cambiarlas.</p>}
      <h4 className={H}>La lista</h4>
      <div className="grid grid-cols-it-campos-3 gap-4">
        <div className="grid gap-2"><Rotulo>Vista</Rotulo><Alternar etiqueta="Vista" valor={p.vista} onCambiar={(v) => setP({ ...p, vista: v as PrefsItems['vista'] })}
          opciones={[{ valor: 'tabla', etiqueta: 'Tabla', icono: 'rows-3' }, { valor: 'mosaico', etiqueta: 'Mosaico', icono: 'layout-grid' }]} /></div>
        <Seleccion etiqueta="Orden" valor={p.orden} onCambiar={(v) => setP({ ...p, orden: v as PrefsItems['orden'] })} opciones={ORDENES_ITEM.map(([v, l]) => ({ valor: v, etiqueta: l }))} deshabilitada={!puede} />
        <Seleccion etiqueta="Ítems por página" valor={String(p.per)} onCambiar={(v) => setP({ ...p, per: Number(v) })} opciones={[12, 24, 48, 96].map((x) => ({ valor: String(x), etiqueta: String(x) }))} deshabilitada={!puede} />
      </div>
      <h4 className={H}>Un ítem nuevo empieza con</h4>
      <div className="grid grid-cols-it-campos-3 gap-4">
        <div className="grid gap-2"><Rotulo>Tipo</Rotulo><Alternar etiqueta="Tipo" valor={p.nuevo.tipo_item} onCambiar={(v) => nv({ tipo_item: v as 'servicio' | 'producto' })}
          opciones={[{ valor: 'servicio', etiqueta: 'Servicio' }, { valor: 'producto', etiqueta: 'Producto' }]} /></div>
        <Seleccion etiqueta="Categoría" valor={p.nuevo.categoria_id ? String(p.nuevo.categoria_id) : ''} onCambiar={(v) => nv({ categoria_id: deUno(v) })} deshabilitada={!puede}
          opciones={[{ valor: '', etiqueta: 'Elegir cada vez' }, ...op.categorias.filter((c) => c.activo).map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))]} />
        <Seleccion etiqueta="Unidad" valor={p.nuevo.unidad_id ? String(p.nuevo.unidad_id) : ''} onCambiar={(v) => nv({ unidad_id: deUno(v) })} deshabilitada={!puede}
          opciones={[{ valor: '', etiqueta: 'Elegir cada vez' }, ...op.unidades.filter((u) => u.activo).map((u) => ({ valor: String(u.id), etiqueta: u.nombre }))]} />
        <Campo etiqueta="ITBIS %" type="number" inputMode="decimal" min={0} max={100} value={p.nuevo.itbis_pct} onChange={(e) => nv({ itbis_pct: Number(e.target.value) || 0 })} />
        <Campo etiqueta="Duración en la agenda (min)" type="number" inputMode="numeric" min={0} value={p.nuevo.duracion_minutos} onChange={(e) => nv({ duracion_minutos: Number(e.target.value) || 0 })} />
      </div>
      <h4 className={H}>Numeración ITM y arrastre</h4>
      <Interruptor checked={p.arrastre} onChange={(e) => setP({ ...p, arrastre: e.target.checked })} etiqueta="Permitir arrastrar ítems en la lista (cambiar código y clasificar)" />
      <div className="grid gap-2"><Rotulo>Al soltar un ítem sobre otro</Rotulo><Alternar etiqueta="Modo del arrastre" valor={p.modo} onCambiar={(v) => setP({ ...p, modo: v as PrefsItems['modo'] })}
        opciones={[{ valor: 'intercambiar', etiqueta: 'Intercambiar', icono: 'arrow-right-left' }, { valor: 'correr', etiqueta: 'Correr', icono: 'arrow-down-up' }]} />
        <span className="text-xs text-muted-foreground">{p.modo === 'intercambiar' ? 'Los dos cambian de código entre sí.' : 'Toma el código del destino y los del medio se corren un lugar.'}</span></div>
      <Interruptor checked={p.confirmar} onChange={(e) => setP({ ...p, confirmar: e.target.checked })} etiqueta="Preguntar antes de cambiar el código" />
      {puede && <div><BotonAvance icono="save" onClick={guardar} listoTexto="Guardadas">Guardar preferencias</BotonAvance></div>}
    </fieldset>
  );
}
