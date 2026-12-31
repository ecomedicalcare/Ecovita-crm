import type { ReactNode } from 'react';
import type { OpcionesItems } from '@ecovita/shared';
import { Campo, CampoArea, Icono, Interruptor, Rotulo, Seleccion, Tarjeta, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { margen } from '../util';
import { COLOR_TIPO, ELEGIBLE, ELEGIDA, ENLACE, SUB } from '../clases';
import { ZonaArchivo } from '../ZonaArchivo';
import { SeccionWeb } from './SeccionWeb';
import { SeccionMapeo } from './SeccionMapeo';
import { achicarImagen, type FormItem, type PonerForm } from './estado';

/** Secciones del formulario (mismos campos y reglas que la API): tipo, datos generales, clasificación, precio y agenda, inventario, codificación, contabilidad e imagen. */
const Sec = ({ ico, t, children }: { ico: string; t: ReactNode; children: ReactNode }) => (
  <Tarjeta libre clase="flex min-w-0 flex-col gap-4 p-6 max-sm:p-4"><h2 className="m-0 flex items-center gap-2 text-base font-bold"><CajaIcono icono={ico} tono="info" /> {t}</h2>{children}</Tarjeta>);
const Rapido = ({ vals, poner, act, fmt, etiqueta }: { vals: number[]; poner: (v: number) => void; act: number; fmt: (v: number) => string; etiqueta: string }) => (
  <div className="flex flex-wrap gap-2" role="group" aria-label={etiqueta}>{vals.map((v) => <Chip key={v} seleccionado={act === v} aria-pressed={act === v} onClick={() => poner(v)}>{fmt(v)}</Chip>)}</div>);
const G3 = 'grid grid-cols-it-campos-3 gap-4', G4 = 'grid grid-cols-it-campos-4 gap-4', ANCHO = 'sm:col-span-2', TODO = 'col-span-full';
const opc = (vacio: string, xs: { valor: string; etiqueta: string }[]) => [{ valor: '', etiqueta: vacio }, ...xs];

export function SeccionesItem({ f, op, poner, errores }: { f: FormItem; op: OpcionesItems; poner: PonerForm; errores: Record<string, string> }) {
  const subs = op.subcategorias.filter((s) => s.categoria_id === f.categoria_id && (s.activo || s.id === f.subcategoria_id));
  const uni = op.unidades.find((u) => u.id === f.unidad_id), inv = f.tipo_item === 'producto' && !!uni?.es_inventariable;
  const m = margen(Number(f.precio) || 0, Number(f.costo_promedio) || 0), e = (k: string) => errores[k] || undefined;
  const elegir = async (file: File | undefined) => { if (!file) return; try { const r = await achicarImagen(file); poner({ imagen: r.url, imagen_b64: r.b64, quitar_imagen: false }); } catch (x) { toast('error', (x as Error).message); } };
  const serv = f.tipo_item === 'servicio';
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Sec ico="shapes" t="Tipo de ítem"><div className="grid grid-cols-iv-tarjetas gap-4" role="radiogroup" aria-label="Tipo de ítem">
        {([['servicio', 'stethoscope', 'Servicio médico', 'Estudios, consultas y procedimientos: ocupan tiempo en la agenda'], ['producto', 'package', 'Producto', 'Algo físico que se vende; puede controlar stock']] as const).map(([v, ico, t, d]) => (
          <button key={v} type="button" role="radio" aria-checked={f.tipo_item === v} className={cn(ELEGIBLE, f.tipo_item === v && ELEGIDA)} style={{ ['--k' as string]: COLOR_TIPO[v] }} onClick={() => poner({ tipo_item: v })}>
            <CajaIcono icono={ico} color={COLOR_TIPO[v]} tamano="lg" /><span className="min-w-0"><b>{t}</b><small className={cn(SUB, 'block')}>{d}</small></span></button>))}</div></Sec>
      <Sec ico="file-text" t="Datos generales"><div className={G3}>
        <Campo id="itNombre" className={ANCHO} etiqueta="Nombre" obligatorio maxLength={100} value={f.nombre} onChange={(x) => poner({ nombre: x.target.value })} error={e('nombre')} data-autofocus
          placeholder={f.tipo_item === 'producto' ? 'Ej.: Guantes de nitrilo talla M (caja 100)' : 'Ej.: Sonografía abdominal completa'} />
        <Seleccion etiqueta="Estatus" valor={f.estatus} onCambiar={(v) => poner({ estatus: v as FormItem['estatus'] })} opciones={[{ valor: 'activo', etiqueta: 'Activo' }, { valor: 'inactivo', etiqueta: 'Inactivo' }]} />
        <CampoArea className={TODO} etiqueta="Descripción" rows={2} maxLength={2000} value={f.descripcion} onChange={(x) => poner({ descripcion: x.target.value })}
          placeholder={f.tipo_item === 'producto' ? 'Opcional: presentación, uso, proveedor, notas internas…' : 'Opcional: preparación del paciente, indicaciones, notas internas…'} />
      </div></Sec>
      <Sec ico="folder-tree" t="Clasificación"><div className={G4}>
        <Seleccion id="itCat" etiqueta="Categoría" obligatorio error={e('categoria_id')} valor={f.categoria_id ? String(f.categoria_id) : ''} onCambiar={(v) => poner({ categoria_id: Number(v) || 0, subcategoria_id: 0 })}
          opciones={opc('Elegir', op.categorias.filter((c) => c.activo || c.id === f.categoria_id).map((c) => ({ valor: String(c.id), etiqueta: c.nombre })))} />
        <Seleccion etiqueta="Subcategoría" deshabilitada={!subs.length} valor={f.subcategoria_id ? String(f.subcategoria_id) : ''} onCambiar={(v) => poner({ subcategoria_id: Number(v) || 0 })}
          opciones={opc('Elegir', subs.map((x) => ({ valor: String(x.id), etiqueta: x.nombre })))} />
        <Seleccion id="itUni" etiqueta="Unidad" obligatorio error={e('unidad_id')} valor={f.unidad_id ? String(f.unidad_id) : ''} onCambiar={(v) => poner({ unidad_id: Number(v) || 0 })}
          opciones={opc('Elegir', op.unidades.filter((u) => u.activo || u.id === f.unidad_id).map((u) => ({ valor: String(u.id), etiqueta: `${u.nombre} ${u.es_inventariable ? '(producto único)' : '(digital/servicio)'}` })))} />
        <Campo etiqueta="Marca" maxLength={80} value={f.marca} onChange={(x) => poner({ marca: x.target.value })} placeholder="Opcional" />
        <p className={cn(SUB, TODO, 'm-0 flex items-start gap-2 [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none')}><Icono n="info" /> La unidad define si el ítem es un producto físico (controla stock) o un servicio / ítem digital.</p>
      </div></Sec>
      <Sec ico="badge-dollar-sign" t={serv ? 'Precio y agenda' : 'Precio'}><div className={G3}>
        <Campo id="itPrecio" etiqueta="Precio RD$" obligatorio type="number" inputMode="decimal" step="0.01" min={0} value={f.precio} onChange={(x) => poner({ precio: x.target.value })} error={e('precio')} />
        <div className="grid content-start gap-2"><Campo etiqueta="ITBIS %" type="number" inputMode="decimal" step="0.01" min={0} max={100} value={f.itbis_pct} onChange={(x) => poner({ itbis_pct: x.target.value })} />
          <Rapido etiqueta="ITBIS rápido" vals={[0, 16, 18]} act={Number(f.itbis_pct)} poner={(v) => poner({ itbis_pct: String(v) })} fmt={(v) => (v ? `${v} %` : 'Exento')} /></div>
        {serv && <div className="grid content-start gap-2"><Campo etiqueta="Duración en la agenda (min)" type="number" inputMode="numeric" min={0} value={f.duracion_minutos} onChange={(x) => poner({ duracion_minutos: x.target.value })} />
          <Rapido etiqueta="Duración rápida" vals={[15, 20, 30, 45, 60]} act={Number(f.duracion_minutos)} poner={(v) => poner({ duracion_minutos: String(v) })} fmt={String} /></div>}
        {serv && <Seleccion etiqueta="Sala o equipo que usa" valor={f.recurso_id ? String(f.recurso_id) : ''} onCambiar={(v) => poner({ recurso_id: Number(v) || 0 })}
          ayuda="La Agenda no da dos citas a la vez en el mismo. Se configuran en Configuraciones › Horarios y feriados."
          opciones={opc('Ninguno', (op.recursos ?? []).map((r) => ({ valor: String(r.id), etiqueta: `${r.tipo === 'sala' ? 'Sala' : 'Equipo'}: ${r.nombre}` })))} />}
        {serv && <div className="grid content-start gap-2"><Rotulo>Se agenda</Rotulo>
          <Interruptor etiqueta="Crea su cita al facturarlo" checked={f.requiere_cita} disabled={!!f.mapeo_region} onChange={(x) => poner({ requiere_cita: x.target.checked })} />
          <span className={SUB}>Encendido: al facturarlo (Ventas o POS) a un paciente se crea su cita en la Agenda, con PACS, evaluación e insumos. Apágalo en cargos que no son estudios.</span></div>}
      </div></Sec>
      {serv && <Sec ico="route" t="Estudio vascular"><SeccionMapeo f={f} poner={poner} /></Sec>}
      {serv && <Sec ico="globe" t="Reserva en línea"><SeccionWeb f={f} poner={poner} /></Sec>}
      {inv && <Sec ico="boxes" t="Control de inventario"><div className={G3}>
        <Campo etiqueta="Stock actual" type="number" inputMode="decimal" step="0.01" min={0} value={f.stock_actual} onChange={(x) => poner({ stock_actual: x.target.value })} />
        <Campo etiqueta="Stock mínimo" ayuda="Por debajo, el ítem sale en «Stock bajo»" type="number" inputMode="decimal" step="0.01" min={0} value={f.stock_minimo} onChange={(x) => poner({ stock_minimo: x.target.value })} />
        <Campo etiqueta="Costo promedio RD$" ayuda={m !== null ? `Margen sobre el precio: ${m} %` : undefined} type="number" inputMode="decimal" step="0.01" min={0} value={f.costo_promedio} onChange={(x) => poner({ costo_promedio: x.target.value })} />
      </div></Sec>}
      <Sec ico="scan-barcode" t="Codificación"><div className={G3}>
        <Campo etiqueta="SKU" maxLength={64} value={f.sku} onChange={(x) => poner({ sku: x.target.value })} />
        <Campo etiqueta="Código de barra" maxLength={64} value={f.codigo_barra} onChange={(x) => poner({ codigo_barra: x.target.value })} placeholder="Escanéalo aquí" />
        <Campo etiqueta="Referencia" maxLength={64} value={f.referencia} onChange={(x) => poner({ referencia: x.target.value })} />
      </div></Sec>
      {op.cuentas.length > 0 && <Sec ico="landmark" t="Contabilidad"><div className={G3}>
        {([['compra', 'Cuenta de compra'], ['venta', 'Cuenta de venta'], ['costo', 'Cuenta de costo']] as const).map(([k, l]) => { const key = `cuenta_${k}_id` as const;
          return <Seleccion key={k} etiqueta={l} valor={f[key] ? String(f[key]) : ''} onCambiar={(v) => poner({ [key]: Number(v) || 0 })}
            opciones={opc('Ninguna', op.cuentas.map((c) => ({ valor: String(c.id), etiqueta: `${c.codigo} — ${c.nombre}` })))} />; })}
      </div></Sec>}
      <Sec ico="image" t="Imagen"><ZonaArchivo icono="image-plus" titulo="Arrastra una imagen o toca para elegirla" detalle="JPG, PNG o WEBP · máx. 4 MB" acepta="image/jpeg,image/png,image/webp" elegir={(x) => void elegir(x)} />
        {(f.imagen && !f.quitar_imagen) && <button type="button" className={cn(ENLACE, 'self-start')} onClick={() => poner({ imagen_b64: '', quitar_imagen: true })}>Quitar la imagen</button>}</Sec>
    </div>
  );
}
