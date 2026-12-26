import { useState } from 'react';
import type { CategoriaItem, OpcionesItems, SubcategoriaItem } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Icono, Interruptor, Seleccion, Tarjeta, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { ACC, BARRA, COLOR_TIPO, FORM_LINEA, SUB } from '../clases';
import { enviar } from '../api';
import { err } from '../util';

/**
 * Árbol de clasificación (Configuraciones › Maestros › Ítems): categorías con su orden (subir / bajar), tipo y estado;
 * subcategorías con modalidad PACS, que se pueden mudar a otra categoría junto con sus ítems. Borrar solo si nada lo usa.
 */
type EdCat = Partial<CategoriaItem> & { nombre: string };
type EdSub = Partial<SubcategoriaItem> & { nombre: string; categoria_id: number };
// Validación en la pantalla antes de enviar: el error queda en su campo y con foco, sin petición 400 (BTN-003, 25-dic).
export const NOMBRE_CORTO = 'El nombre debe tener al menos 2 caracteres.';
export const enfocar = (f: HTMLElement) => f.querySelector<HTMLInputElement>('input[aria-invalid="true"], input')?.focus();
const hacer = async (accion: string, d: Record<string, unknown>) => { try { const r = await enviar<{ msg: string }>(accion, d); toast('ok', r.msg); return true; } catch (x) { toast('error', err(x)); return false; } };

export function ArbolClasif({ op, editar }: { op: OpcionesItems; editar: boolean }) {
  const [cat, setCat0] = useState<EdCat | null>(null), [errCat, setErrCat] = useState(''), [sub, setSub] = useState<EdSub | null>(null), [inactivas, setInactivas] = useState(false);
  const setCat = (v: EdCat | null) => { setErrCat(''); setCat0(v); };
  const cats = op.categorias.filter((c) => inactivas || c.activo);
  const mover = (i: number, d: -1 | 1) => { const ids = op.categorias.map((c) => c.id), j = i + d; if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!]; void hacer('reordenar_categorias', { orden: ids }); };
  const borrar = async (accion: string, id: number, nombre: string) => {
    if ((await confirmar({ title: `¿Eliminar «${nombre}»?`, text: 'Solo se puede si ningún ítem la usa.', icon: 'warning', confirmButtonText: 'Sí, eliminar' })).isConfirmed) await hacer(accion, { id });
  };
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className={BARRA}><Interruptor checked={inactivas} onChange={(e) => setInactivas(e.target.checked)} etiqueta="Mostrar inactivas" />
        {editar && <Boton variante="soft" tamano="sm" icono="folder-plus" onClick={() => setCat({ nombre: '', tipo_item: 'servicio', activo: true })}>Nueva categoría</Boton>}</div>
      {cat && <Tarjeta como="form" libre clase={FORM_LINEA} onSubmit={(e) => { e.preventDefault(); if (cat.nombre.trim().length < 2) { setErrCat(NOMBRE_CORTO); const f = e.currentTarget; requestAnimationFrame(() => enfocar(f)); return; } void hacer('guardar_categoria', { ...cat }).then((ok) => ok && setCat(null)); }}>
        <Campo className="flex-1 basis-44" maxLength={80} value={cat.nombre} onChange={(e) => { setErrCat(''); setCat0({ ...cat, nombre: e.target.value }); }} placeholder="Nombre de la categoría" aria-label="Nombre de la categoría" error={errCat || undefined} autoFocus />
        <Seleccion className="flex-1 basis-40" aria-label="Tipo" valor={cat.tipo_item} onCambiar={(v) => setCat({ ...cat, tipo_item: v as CategoriaItem['tipo_item'] })} opciones={[{ valor: 'servicio', etiqueta: 'Servicios' }, { valor: 'producto', etiqueta: 'Productos' }]} />
        <Boton onClick={() => setCat(null)}>Cancelar</Boton><Boton type="submit" variante="primary" icono="save">{cat.id ? 'Guardar' : 'Crear'}</Boton></Tarjeta>}
      <ol className="m-0 grid list-none gap-2 p-0">{cats.map((c) => { const i = op.categorias.findIndex((x) => x.id === c.id), subs = op.subcategorias.filter((s) => s.categoria_id === c.id && (inactivas || s.activo));
        return (
          <li key={c.id} className={cn('rounded-xl border border-l-4 border-border border-l-k p-2', !c.activo && 'opacity-60')} style={{ ['--k' as string]: COLOR_TIPO[c.tipo_item === 'producto' ? 'producto' : 'servicio'] }}>
            <div className="flex flex-wrap items-center gap-2 [&>svg]:size-4 [&>svg]:text-k"><Icono n={c.tipo_item === 'producto' ? 'package' : 'folder-open'} /><b>{c.nombre}</b><small className={SUB}>{c.items} ítem(s)</small>
              {editar && <span className={ACC}>
                <BotonIcono icono="arrow-up" etiqueta="Subir" disabled={i === 0} onClick={() => mover(i, -1)} /><BotonIcono icono="arrow-down" etiqueta="Bajar" disabled={i === op.categorias.length - 1} onClick={() => mover(i, 1)} />
                <BotonIcono icono="plus" etiqueta={`Nueva subcategoría en ${c.nombre}`} onClick={() => setSub({ nombre: '', categoria_id: c.id, pacs_modalidad: '', activo: true })} />
                <BotonIcono icono="pencil" etiqueta={`Editar ${c.nombre}`} onClick={() => setCat({ ...c })} />
                <BotonIcono icono={c.activo ? 'eye-off' : 'eye'} etiqueta={`${c.activo ? 'Desactivar' : 'Activar'} ${c.nombre}`} onClick={() => void hacer('alternar', { tipo: 'categoria', id: c.id })} />
                <BotonIcono icono="trash-2" etiqueta={`Eliminar ${c.nombre}`} onClick={() => void borrar('eliminar_categoria', c.id, c.nombre)} /></span>}</div>
            {sub && sub.categoria_id === c.id && !sub.id && <FormSub s={sub} setS={setSub} op={op} />}
            {subs.length > 0 && <ul className="m-0 mt-2 grid list-none gap-2 p-0 pl-4">{subs.map((s) => sub?.id === s.id ? <li key={s.id}><FormSub s={sub} setS={setSub} op={op} /></li> : (
              <li key={s.id} className={cn('flex flex-wrap items-center gap-2 text-sm [&>svg]:size-3.5 [&>svg]:text-muted-foreground', !s.activo && 'opacity-60')}><Icono n="corner-down-right" /><span>{s.nombre}</span>{s.pacs_modalidad && <Insignia>{s.pacs_modalidad}</Insignia>}
                <small className={SUB}>{s.items}</small>
                {editar && <span className={ACC}><BotonIcono icono="pencil" etiqueta={`Editar o mover ${s.nombre}`} onClick={() => setSub({ ...s })} />
                  <BotonIcono icono={s.activo ? 'eye-off' : 'eye'} etiqueta={`${s.activo ? 'Desactivar' : 'Activar'} ${s.nombre}`} onClick={() => void hacer('alternar', { tipo: 'subcategoria', id: s.id })} />
                  <BotonIcono icono="trash-2" etiqueta={`Eliminar ${s.nombre}`} onClick={() => void borrar('eliminar_subcategoria', s.id, s.nombre)} /></span>}</li>))}</ul>}
          </li>); })}</ol>
    </div>
  );
}

function FormSub({ s, setS, op }: { s: EdSub; setS: (v: EdSub | null) => void; op: OpcionesItems }) {
  // Si cambia de categoría, se muda junto con sus ítems (mover_subcategoria)
  const [error, setError] = useState('');
  const guardar = async () => {
    const orig = op.subcategorias.find((x) => x.id === s.id);
    const ok = orig && orig.categoria_id !== s.categoria_id && orig.nombre === s.nombre && (orig.pacs_modalidad ?? '') === (s.pacs_modalidad ?? '')
      ? await hacer('mover_subcategoria', { id: s.id, categoria_id: s.categoria_id }) : await hacer('guardar_subcategoria', { ...s });
    if (ok) setS(null);
  };
  return (
    <Tarjeta como="form" libre clase={cn(FORM_LINEA, 'mt-1 w-full')} onSubmit={(e) => { e.preventDefault(); if (s.nombre.trim().length < 2) { setError(NOMBRE_CORTO); const f = e.currentTarget; requestAnimationFrame(() => enfocar(f)); return; } void guardar(); }}>
      <Campo className="flex-1 basis-44" maxLength={80} value={s.nombre} onChange={(e) => { setError(''); setS({ ...s, nombre: e.target.value }); }} placeholder="Nombre de la subcategoría" aria-label="Nombre de la subcategoría" error={error || undefined} autoFocus />
      <Seleccion className="flex-1 basis-40" aria-label="Categoría" valor={String(s.categoria_id)} onCambiar={(v) => setS({ ...s, categoria_id: Number(v) })} opciones={op.categorias.map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))} />
      <Campo className="flex-none basis-36" maxLength={10} value={s.pacs_modalidad ?? ''} onChange={(e) => setS({ ...s, pacs_modalidad: e.target.value.toUpperCase() })} placeholder="Modalidad PACS (US, CR…)" aria-label="Modalidad PACS" />
      <Boton onClick={() => setS(null)}>Cancelar</Boton><Boton type="submit" variante="primary" icono="save">{s.id ? 'Guardar' : 'Crear'}</Boton>
    </Tarjeta>
  );
}
