import { useState } from 'react';
import type { CategoriaItem, OpcionesItems, SubcategoriaItem } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, confirmar, toast } from '@/kit';
import { enviar } from '../api';
import { err } from '../util';

/**
 * Árbol de clasificación (Configuraciones › Ítems del CRM): categorías con su orden (subir / bajar), tipo y estado;
 * subcategorías con modalidad PACS, que se pueden mudar a otra categoría junto con sus ítems. Borrar solo si nada lo usa.
 */
type EdCat = Partial<CategoriaItem> & { nombre: string };
type EdSub = Partial<SubcategoriaItem> & { nombre: string; categoria_id: number };
const hacer = async (accion: string, d: Record<string, unknown>) => { try { const r = await enviar<{ msg: string }>(accion, d); toast('ok', r.msg); return true; } catch (x) { toast('error', err(x)); return false; } };

export function ArbolClasif({ op, editar }: { op: OpcionesItems; editar: boolean }) {
  const [cat, setCat] = useState<EdCat | null>(null), [sub, setSub] = useState<EdSub | null>(null), [inactivas, setInactivas] = useState(false);
  const cats = op.categorias.filter((c) => inactivas || c.activo);
  const mover = (i: number, d: -1 | 1) => { const ids = op.categorias.map((c) => c.id), j = i + d; if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!]; void hacer('reordenar_categorias', { orden: ids }); };
  const borrar = async (accion: string, id: number, nombre: string) => {
    if ((await confirmar({ title: `¿Eliminar «${nombre}»?`, text: 'Solo se puede si ningún ítem la usa.', icon: 'warning', confirmButtonText: 'Sí, eliminar' })).isConfirmed) await hacer(accion, { id });
  };
  return (
    <div className="ck-apilado">
      <div className="it-cl__barra"><Interruptor checked={inactivas} onChange={(e) => setInactivas(e.target.checked)} etiqueta="Mostrar inactivas" />
        {editar && <Boton variante="soft" tamano="sm" icono="folder-plus" onClick={() => setCat({ nombre: '', tipo_item: 'servicio', activo: true })}>Nueva categoría</Boton>}</div>
      {cat && <form className="ck-card it-cl__form" onSubmit={(e) => { e.preventDefault(); void hacer('guardar_categoria', { ...cat }).then((ok) => ok && setCat(null)); }}>
        <input className="ck-input" maxLength={80} value={cat.nombre} onChange={(e) => setCat({ ...cat, nombre: e.target.value })} placeholder="Nombre de la categoría" aria-label="Nombre de la categoría" autoFocus />
        <select className="ck-select" value={cat.tipo_item} onChange={(e) => setCat({ ...cat, tipo_item: e.target.value as CategoriaItem['tipo_item'] })} aria-label="Tipo"><option value="servicio">Servicios</option><option value="producto">Productos</option></select>
        <Boton onClick={() => setCat(null)}>Cancelar</Boton><Boton type="submit" variante="primary" icono="save">{cat.id ? 'Guardar' : 'Crear'}</Boton></form>}
      <ol className="it-arbol">{cats.map((c) => { const i = op.categorias.findIndex((x) => x.id === c.id), subs = op.subcategorias.filter((s) => s.categoria_id === c.id && (inactivas || s.activo));
        return (
          <li key={c.id} className={`it-arbol__cat is-${c.tipo_item}${c.activo ? '' : ' is-off'}`}>
            <div className="it-arbol__fila"><Icono n={c.tipo_item === 'producto' ? 'package' : 'folder-open'} /><b>{c.nombre}</b><small className="ck-muted">{c.items} ítem(s)</small>
              {editar && <span className="it-arbol__acc">
                <BotonIcono icono="arrow-up" etiqueta="Subir" disabled={i === 0} onClick={() => mover(i, -1)} /><BotonIcono icono="arrow-down" etiqueta="Bajar" disabled={i === op.categorias.length - 1} onClick={() => mover(i, 1)} />
                <BotonIcono icono="plus" etiqueta="Nueva subcategoría" onClick={() => setSub({ nombre: '', categoria_id: c.id, pacs_modalidad: '', activo: true })} />
                <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setCat({ ...c })} />
                <BotonIcono icono={c.activo ? 'eye-off' : 'eye'} etiqueta={c.activo ? 'Desactivar' : 'Activar'} onClick={() => void hacer('alternar', { tipo: 'categoria', id: c.id })} />
                <BotonIcono icono="trash-2" etiqueta="Eliminar" onClick={() => void borrar('eliminar_categoria', c.id, c.nombre)} /></span>}</div>
            {sub && sub.categoria_id === c.id && !sub.id && <FormSub s={sub} setS={setSub} op={op} />}
            {subs.length > 0 && <ul className="it-arbol__subs">{subs.map((s) => sub?.id === s.id ? <li key={s.id}><FormSub s={sub} setS={setSub} op={op} /></li> : (
              <li key={s.id} className={s.activo ? '' : 'is-off'}><Icono n="corner-down-right" /><span>{s.nombre}</span>{s.pacs_modalidad && <span className="ck-tag">{s.pacs_modalidad}</span>}
                <small className="ck-muted">{s.items}</small>
                {editar && <span className="it-arbol__acc"><BotonIcono icono="pencil" etiqueta="Editar o mover" onClick={() => setSub({ ...s })} />
                  <BotonIcono icono={s.activo ? 'eye-off' : 'eye'} etiqueta={s.activo ? 'Desactivar' : 'Activar'} onClick={() => void hacer('alternar', { tipo: 'subcategoria', id: s.id })} />
                  <BotonIcono icono="trash-2" etiqueta="Eliminar" onClick={() => void borrar('eliminar_subcategoria', s.id, s.nombre)} /></span>}</li>))}</ul>}
          </li>); })}</ol>
    </div>
  );
}

function FormSub({ s, setS, op }: { s: EdSub; setS: (v: EdSub | null) => void; op: OpcionesItems }) {
  // Si cambia de categoría, se muda junto con sus ítems (mover_subcategoria del CRM)
  const guardar = async () => {
    const orig = op.subcategorias.find((x) => x.id === s.id);
    const ok = orig && orig.categoria_id !== s.categoria_id && orig.nombre === s.nombre && (orig.pacs_modalidad ?? '') === (s.pacs_modalidad ?? '')
      ? await hacer('mover_subcategoria', { id: s.id, categoria_id: s.categoria_id }) : await hacer('guardar_subcategoria', { ...s });
    if (ok) setS(null);
  };
  return (
    <form className="ck-card it-cl__form" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <input className="ck-input" maxLength={80} value={s.nombre} onChange={(e) => setS({ ...s, nombre: e.target.value })} placeholder="Nombre de la subcategoría" aria-label="Nombre de la subcategoría" autoFocus />
      <select className="ck-select" value={s.categoria_id} onChange={(e) => setS({ ...s, categoria_id: Number(e.target.value) })} aria-label="Categoría">
        {op.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
      <input className="ck-input it-cl__mod" maxLength={10} value={s.pacs_modalidad ?? ''} onChange={(e) => setS({ ...s, pacs_modalidad: e.target.value.toUpperCase() })} placeholder="Modalidad PACS (US, CR…)" aria-label="Modalidad PACS" />
      <Boton onClick={() => setS(null)}>Cancelar</Boton><Boton type="submit" variante="primary" icono="save">{s.id ? 'Guardar' : 'Crear'}</Boton>
    </form>
  );
}
