import { useEffect, useState } from 'react';
import { ORDENES_ITEM, type OpcionesItems, type PrefsItems } from '@ecovita/shared';
import { Alternar, BotonAvance, Interruptor, toast } from '@/kit';
import { enviar } from '../api';
import { err } from '../util';

/** Preferencias del catálogo (Configuraciones › Ítems): cómo abre la lista, con qué valores empieza un ítem nuevo y el arrastre. */
export function PrefsClasif({ op, puede }: { op: OpcionesItems; puede: boolean }) {
  const [p, setP] = useState<PrefsItems>(op.prefs);
  useEffect(() => setP(op.prefs), [op.prefs]);
  const nv = (c: Partial<PrefsItems['nuevo']>) => setP({ ...p, nuevo: { ...p.nuevo, ...c } });
  const guardar = async () => { try { const r = await enviar<{ msg: string }>('guardar_prefs', { ...p }); toast('ok', r.msg); } catch (x) { toast('error', err(x)); throw x; } };
  return (
    <fieldset className="ck-apilado it-prefs" disabled={!puede}>
      {!puede && <p className="ck-muted">Necesitas el permiso de Configuraciones › Ítems para cambiarlas.</p>}
      <h4>La lista</h4>
      <div className="it-grid it-grid--3">
        <div className="ck-field"><span className="ck-label">Vista</span><Alternar etiqueta="Vista" valor={p.vista} onCambiar={(v) => setP({ ...p, vista: v as PrefsItems['vista'] })}
          opciones={[{ valor: 'tabla', etiqueta: 'Tabla', icono: 'rows-3' }, { valor: 'mosaico', etiqueta: 'Mosaico', icono: 'layout-grid' }]} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="itPfOrden">Orden</label><select id="itPfOrden" className="ck-select" value={p.orden} onChange={(e) => setP({ ...p, orden: e.target.value as PrefsItems['orden'] })}>
          {ORDENES_ITEM.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div className="ck-field"><label className="ck-label" htmlFor="itPfPer">Ítems por página</label><select id="itPfPer" className="ck-select" value={p.per} onChange={(e) => setP({ ...p, per: Number(e.target.value) })}>
          {[12, 24, 48, 96].map((x) => <option key={x} value={x}>{x}</option>)}</select></div>
      </div>
      <h4>Un ítem nuevo empieza con</h4>
      <div className="it-grid it-grid--3">
        <div className="ck-field"><span className="ck-label">Tipo</span><Alternar etiqueta="Tipo" valor={p.nuevo.tipo_item} onCambiar={(v) => nv({ tipo_item: v as 'servicio' | 'producto' })}
          opciones={[{ valor: 'servicio', etiqueta: 'Servicio' }, { valor: 'producto', etiqueta: 'Producto' }]} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="itPfCat">Categoría</label><select id="itPfCat" className="ck-select" value={p.nuevo.categoria_id || ''} onChange={(e) => nv({ categoria_id: Number(e.target.value) || 0 })}>
          <option value="">— Elegir cada vez —</option>{op.categorias.filter((c) => c.activo).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>
        <div className="ck-field"><label className="ck-label" htmlFor="itPfUni">Item Unidad</label><select id="itPfUni" className="ck-select" value={p.nuevo.unidad_id || ''} onChange={(e) => nv({ unidad_id: Number(e.target.value) || 0 })}>
          <option value="">— Elegir cada vez —</option>{op.unidades.filter((u) => u.activo).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></div>
        <div className="ck-field"><label className="ck-label" htmlFor="itPfItbis">ITBIS %</label><input id="itPfItbis" className="ck-input" type="number" min={0} max={100} value={p.nuevo.itbis_pct} onChange={(e) => nv({ itbis_pct: Number(e.target.value) || 0 })} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="itPfDur">Duración en la agenda (min)</label><input id="itPfDur" className="ck-input" type="number" min={0} value={p.nuevo.duracion_minutos} onChange={(e) => nv({ duracion_minutos: Number(e.target.value) || 0 })} /></div>
      </div>
      <h4>Numeración ITM y arrastre</h4>
      <Interruptor checked={p.arrastre} onChange={(e) => setP({ ...p, arrastre: e.target.checked })} etiqueta="Permitir arrastrar ítems en la lista (cambiar código y clasificar)" />
      <div className="ck-field"><span className="ck-label">Al soltar un ítem sobre otro</span><Alternar etiqueta="Modo del arrastre" valor={p.modo} onCambiar={(v) => setP({ ...p, modo: v as PrefsItems['modo'] })}
        opciones={[{ valor: 'intercambiar', etiqueta: 'Intercambiar', icono: 'arrow-right-left' }, { valor: 'correr', etiqueta: 'Correr', icono: 'arrow-down-up' }]} />
        <span className="ck-hint">{p.modo === 'intercambiar' ? 'Los dos cambian de código entre sí.' : 'Toma el código del destino y los del medio se corren un lugar.'}</span></div>
      <Interruptor checked={p.confirmar} onChange={(e) => setP({ ...p, confirmar: e.target.checked })} etiqueta="Preguntar antes de cambiar el código" />
      {puede && <div><BotonAvance icono="save" onClick={guardar} listoTexto="Guardadas">Guardar preferencias</BotonAvance></div>}
    </fieldset>
  );
}
