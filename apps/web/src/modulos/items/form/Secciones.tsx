import type { ReactNode } from 'react';
import type { OpcionesItems } from '@ecovita/shared';
import { Icono, Interruptor, toast } from '@/kit';
import { margen } from '../util';
import { SeccionWeb } from './SeccionWeb';
import { SeccionMapeo } from './SeccionMapeo';
import { achicarImagen, type FormItem, type PonerForm } from './estado';

/** Secciones del formulario de item.php (mismos campos y reglas): tipo, datos generales, clasificación, precio y agenda, inventario, codificación, contabilidad e imagen. */
const Sec = ({ ico, t, extra, children }: { ico: string; t: ReactNode; extra?: ReactNode; children: ReactNode }) => (
  <section className="ck-card it-fs"><h2 className="it-fs__t"><span className="ck-sec__ico"><Icono n={ico} /></span> {t}{extra}</h2>{children}</section>);
const Campo = ({ id, l, req, hint, children, ancho }: { id: string; l: string; req?: boolean; hint?: ReactNode; children: ReactNode; ancho?: boolean }) => (
  <div className={`ck-field${ancho ? ' it-span' : ''}`}><label className="ck-label" htmlFor={id}>{l}{req && <span className="it-req"> *</span>}</label>{children}{hint && <span className="ck-hint">{hint}</span>}</div>);
const Rapido = ({ vals, poner, act, fmt }: { vals: number[]; poner: (v: number) => void; act: number; fmt: (v: number) => string }) => (
  <div className="it-quick" role="group">{vals.map((v) => <button key={v} type="button" className={`ck-chip${act === v ? ' is-on' : ''}`} aria-pressed={act === v} onClick={() => poner(v)}>{fmt(v)}</button>)}</div>);

export function SeccionesItem({ f, op, poner, errores }: { f: FormItem; op: OpcionesItems; poner: PonerForm; errores: Record<string, string> }) {
  const subs = op.subcategorias.filter((s) => s.categoria_id === f.categoria_id && (s.activo || s.id === f.subcategoria_id));
  const uni = op.unidades.find((u) => u.id === f.unidad_id), inv = f.tipo_item === 'producto' && !!uni?.es_inventariable;
  const m = margen(Number(f.precio) || 0, Number(f.costo_promedio) || 0), e = (k: string) => errores[k] && <span className="ck-hint it-err">{errores[k]}</span>;
  const elegir = async (file: File | undefined) => { if (!file) return; try { const r = await achicarImagen(file); poner({ imagen: r.url, imagen_b64: r.b64, quitar_imagen: false }); } catch (x) { toast('error', (x as Error).message); } };
  return (
    <div className="it-form__main ck-apilado">
      <Sec ico="shapes" t="Tipo de ítem"><div className="it-tipo" role="radiogroup" aria-label="Tipo de ítem">
        {([['servicio', 'stethoscope', 'Servicio médico', 'Estudios, consultas y procedimientos: ocupan tiempo en la agenda'], ['producto', 'package', 'Producto', 'Algo físico que se vende; puede controlar stock']] as const).map(([v, ico, t, d]) => (
          <button key={v} type="button" role="radio" aria-checked={f.tipo_item === v} className={`it-tipo__b is-${v}${f.tipo_item === v ? ' is-on' : ''}`} onClick={() => poner({ tipo_item: v })}>
            <span className="it-tipo__ico"><Icono n={ico} /></span><span><b>{t}</b><small>{d}</small></span></button>))}</div></Sec>
      <Sec ico="file-text" t="Datos generales"><div className="it-grid it-grid--3">
        <Campo id="itNombre" l="Nombre" req ancho><input id="itNombre" className="ck-input" maxLength={100} value={f.nombre} onChange={(x) => poner({ nombre: x.target.value })} placeholder={f.tipo_item === 'producto' ? 'Ej.: Guantes de nitrilo talla M (caja 100)' : 'Ej.: Sonografía abdominal completa'} data-autofocus />{e('nombre')}</Campo>
        <Campo id="itEstatus" l="Estatus"><select id="itEstatus" className="ck-select" value={f.estatus} onChange={(x) => poner({ estatus: x.target.value as FormItem['estatus'] })}><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></Campo>
        <div className="ck-field it-span-all"><label className="ck-label" htmlFor="itDesc">Descripción</label>
          <textarea id="itDesc" className="ck-input" rows={2} maxLength={2000} value={f.descripcion} onChange={(x) => poner({ descripcion: x.target.value })} placeholder={f.tipo_item === 'producto' ? 'Opcional: presentación, uso, proveedor, notas internas…' : 'Opcional: preparación del paciente, indicaciones, notas internas…'} /></div>
      </div></Sec>
      <Sec ico="folder-tree" t="Clasificación"><div className="it-grid it-grid--4">
        <Campo id="itCat" l="Categoría" req><select id="itCat" className="ck-select" value={f.categoria_id || ''} onChange={(x) => poner({ categoria_id: Number(x.target.value) || 0, subcategoria_id: 0 })}>
          <option value="">— Seleccionar —</option>{op.categorias.filter((c) => c.activo || c.id === f.categoria_id).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>{e('categoria_id')}</Campo>
        <Campo id="itSub" l="Subcategoría"><select id="itSub" className="ck-select" value={f.subcategoria_id || ''} disabled={!subs.length} onChange={(x) => poner({ subcategoria_id: Number(x.target.value) || 0 })}>
          <option value="">— Seleccionar —</option>{subs.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></Campo>
        <Campo id="itUni" l="Item Unidad" req><select id="itUni" className="ck-select" value={f.unidad_id || ''} onChange={(x) => poner({ unidad_id: Number(x.target.value) || 0 })}>
          <option value="">— Seleccionar —</option>{op.unidades.filter((u) => u.activo || u.id === f.unidad_id).map((u) => <option key={u.id} value={u.id}>{u.nombre} {u.es_inventariable ? '(producto único)' : '(digital/servicio)'}</option>)}</select>{e('unidad_id')}</Campo>
        <Campo id="itMarca" l="Marca"><input id="itMarca" className="ck-input" maxLength={80} value={f.marca} onChange={(x) => poner({ marca: x.target.value })} placeholder="Opcional" /></Campo>
        <p className="ck-hint it-span-all"><Icono n="info" /> La unidad define si el ítem es un producto físico (controla stock) o un servicio / ítem digital.</p>
      </div></Sec>
      <Sec ico="badge-dollar-sign" t={f.tipo_item === 'servicio' ? 'Precio y agenda' : 'Precio'}><div className="it-grid it-grid--3">
        <Campo id="itPrecio" l="Precio RD$" req><input id="itPrecio" className="ck-input" type="number" step="0.01" min={0} value={f.precio} onChange={(x) => poner({ precio: x.target.value })} />{e('precio')}</Campo>
        <Campo id="itItbis" l="ITBIS %"><input id="itItbis" className="ck-input" type="number" step="0.01" min={0} max={100} value={f.itbis_pct} onChange={(x) => poner({ itbis_pct: x.target.value })} />
          <Rapido vals={[0, 16, 18]} act={Number(f.itbis_pct)} poner={(v) => poner({ itbis_pct: String(v) })} fmt={(v) => (v ? `${v} %` : 'Exento')} /></Campo>
        {f.tipo_item === 'servicio' && <Campo id="itDur" l="Duración en la agenda (min)"><input id="itDur" className="ck-input" type="number" min={0} value={f.duracion_minutos} onChange={(x) => poner({ duracion_minutos: x.target.value })} />
          <Rapido vals={[15, 20, 30, 45, 60]} act={Number(f.duracion_minutos)} poner={(v) => poner({ duracion_minutos: String(v) })} fmt={String} /></Campo>}
        {f.tipo_item === 'servicio' && <Campo id="itRec" l="Sala o equipo que usa"><select id="itRec" className="ck-select" value={f.recurso_id || ''} onChange={(x) => poner({ recurso_id: Number(x.target.value) || 0 })}>
          <option value="">Ninguno</option>{(op.recursos ?? []).map((r) => <option key={r.id} value={r.id}>{r.tipo === 'sala' ? 'Sala' : 'Equipo'}: {r.nombre}</option>)}</select>
          <span className="ck-hint">La Agenda no da dos citas a la vez en el mismo. Se configuran en Configuraciones › Horarios y feriados.</span></Campo>}
        {f.tipo_item === 'servicio' && <div className="ck-field"><span className="ck-label">Se agenda</span>
          <Interruptor etiqueta="Crea su cita al facturarlo" checked={f.requiere_cita} disabled={!!f.mapeo_region} onChange={(e) => poner({ requiere_cita: e.target.checked })} />
          <span className="ck-hint">Encendido: al facturarlo (Ventas o POS) a un paciente se crea su cita en la Agenda, con PACS, evaluación e insumos. Apágalo en cargos que no son estudios.</span></div>}
      </div></Sec>
      {f.tipo_item === 'servicio' && <Sec ico="route" t="Mapa vascular"><SeccionMapeo f={f} poner={poner} /></Sec>}
      {f.tipo_item === 'servicio' && <Sec ico="globe" t="Reserva en línea"><SeccionWeb f={f} poner={poner} /></Sec>}
      {inv && <Sec ico="boxes" t="Control de inventario"><div className="it-grid it-grid--3">
        <Campo id="itStock" l="Stock actual"><input id="itStock" className="ck-input" type="number" step="0.01" min={0} value={f.stock_actual} onChange={(x) => poner({ stock_actual: x.target.value })} /></Campo>
        <Campo id="itMin" l="Stock mínimo" hint="Por debajo, el ítem sale en «Stock bajo»"><input id="itMin" className="ck-input" type="number" step="0.01" min={0} value={f.stock_minimo} onChange={(x) => poner({ stock_minimo: x.target.value })} /></Campo>
        <Campo id="itCosto" l="Costo promedio RD$" hint={m !== null ? `Margen sobre el precio: ${m} %` : undefined}><input id="itCosto" className="ck-input" type="number" step="0.01" min={0} value={f.costo_promedio} onChange={(x) => poner({ costo_promedio: x.target.value })} /></Campo>
      </div></Sec>}
      <Sec ico="scan-barcode" t="Codificación"><div className="it-grid it-grid--3">
        <Campo id="itSku" l="SKU"><input id="itSku" className="ck-input" maxLength={64} value={f.sku} onChange={(x) => poner({ sku: x.target.value })} /></Campo>
        <Campo id="itBarra" l="Código de barra"><input id="itBarra" className="ck-input" maxLength={64} value={f.codigo_barra} onChange={(x) => poner({ codigo_barra: x.target.value })} placeholder="Escanéalo aquí" /></Campo>
        <Campo id="itRef" l="Referencia"><input id="itRef" className="ck-input" maxLength={64} value={f.referencia} onChange={(x) => poner({ referencia: x.target.value })} /></Campo>
      </div></Sec>
      {op.cuentas.length > 0 && <Sec ico="landmark" t="Contabilidad"><div className="it-grid it-grid--3">
        {([['compra', 'Cuenta de compra'], ['venta', 'Cuenta de venta'], ['costo', 'Cuenta de costo']] as const).map(([k, l]) => { const key = `cuenta_${k}_id` as const;
          return <Campo key={k} id={`itCta_${k}`} l={l}><select id={`itCta_${k}`} className="ck-select" value={f[key] || ''} onChange={(x) => poner({ [key]: Number(x.target.value) || 0 })}>
            <option value="">— Ninguna —</option>{op.cuentas.map((c) => <option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>)}</select></Campo>; })}
      </div></Sec>}
      <Sec ico="image" t="Imagen"><label className="it-drop" onDragOver={(x) => x.preventDefault()} onDrop={(x) => { x.preventDefault(); void elegir(x.dataTransfer.files[0]); }}>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(x) => void elegir(x.target.files?.[0])} />
        <span className="it-drop__ico"><Icono n="image-plus" /></span><span className="it-drop__t"><b>Arrastra una imagen o toca para elegirla</b><small>JPG, PNG o WEBP · máx. 4 MB</small></span></label>
        {(f.imagen && !f.quitar_imagen) && <button type="button" className="it-link" onClick={() => poner({ imagen_b64: '', quitar_imagen: true })}>Quitar la imagen</button>}</Sec>
    </div>
  );
}
