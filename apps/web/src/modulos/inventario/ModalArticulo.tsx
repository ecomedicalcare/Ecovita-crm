import { useEffect, useState } from 'react';
import { ESTADOS_INV, catInfo, estadoInv, nivelInv, type ArticuloInv, type OpcionesInv } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, confirmar, toast } from '@/kit';
import { codigo, enviar } from './api';
import { Escaner, hayCamara } from './Escaner';
import { cant, err } from './util';

/**
 * Nuevo / editar / duplicar artículo (ivArtModal del CRM): identificación con código sugerido por categoría, existencias
 * (la inicial entra como movimiento al kardex), costo (solo se escribe a mano si no hay existencias: luego lo fija el promedio
 * de las compras), almacén, lote, vencimiento y código de barras (lector USB o cámara).
 */
const VACIO = { nombre: '', categoria: '', codigo: '', area: '', unidad: 'unidad', presentacion: '', marca: '', stock_inicial: '', stock_minimo: '', stock_maximo: '',
  costo_unitario: '', ubicacion: '', proveedor: '', lote: '', fecha_vencimiento: '', codigo_barras: '', estatus: 'activo', descripcion: '', notas: '' };
type Form = typeof VACIO;
export interface PedidoArt { a?: ArticuloInv; duplicar?: boolean }
interface Props { pedido: PedidoArt | null; op: OpcionesInv; onCerrar: () => void; alGuardar: (id: number) => void }
const deArt = (a: ArticuloInv, dup: boolean): Form => ({ ...VACIO, ...Object.fromEntries(Object.keys(VACIO).map((k) => [k, a[k as keyof ArticuloInv] == null ? '' : String(a[k as keyof ArticuloInv])])),
  ...(dup ? { codigo: '', nombre: `${a.nombre} (copia)`, codigo_barras: '', lote: '', fecha_vencimiento: '', stock_inicial: '' } : {}) });

export function ModalArticulo({ pedido, op, onCerrar, alGuardar }: Props) {
  const [f, setF] = useState<Form>(VACIO), [sucio, setSucio] = useState(false), [ocupado, setOcupado] = useState(false), [cam, setCam] = useState(false);
  const a = pedido?.a, edita = !!a && !pedido?.duplicar, conStock = edita && (a?.stock_actual ?? 0) > 0;
  useEffect(() => { if (pedido) { setF(a ? deArt(a, !!pedido.duplicar) : VACIO); setSucio(false); } }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = (k: keyof Form, v: string) => { setF((x) => ({ ...x, [k]: v, ...(k === 'categoria' && !x.area && catInfo(v).area ? { area: catInfo(v).area } : {}) })); setSucio(true); };
  const sugerir = () => { if (!f.categoria.trim()) return toast('warn', 'Elige primero la categoría.'); void codigo(f.categoria).then((r) => poner('codigo', r.codigo)).catch((e: Error) => toast('error', e.message)); };
  const campo = (k: keyof Form, l: string, o: { req?: boolean; max?: number; ph?: string; list?: string; tipo?: string; hint?: string; dis?: boolean; span?: boolean } = {}) => (
    <label className={`ck-field${o.span ? ' ck-span-2' : ''}`}><span className="ck-label">{l}{o.req && <span className="req"> *</span>}</span>
      <input className="ck-input" name={k} type={o.tipo ?? 'text'} value={f[k]} maxLength={o.max} placeholder={o.ph} list={o.list} disabled={o.dis} required={o.req}
        min={o.tipo === 'number' ? 0 : undefined} step={o.tipo === 'number' ? '0.01' : undefined} inputMode={o.tipo === 'number' ? 'decimal' : undefined} onChange={(e) => poner(k, e.target.value)} />
      {o.hint && <span className="ck-hint">{o.hint}</span>}</label>);
  const n = (v: string) => Number(v) || 0;
  const vista = { stock_actual: edita ? a!.stock_actual : n(f.stock_inicial), stock_minimo: n(f.stock_minimo), stock_maximo: f.stock_maximo ? n(f.stock_maximo) : null, entradas_total: 1, stock_inicial: 1 };
  const e = ESTADOS_INV[estadoInv(vista, op.ajustes.factor)], nv = nivelInv(vista);
  const antesDeCerrar = async () => !sucio || (await confirmar({ title: '¿Cerrar sin guardar?', text: 'Se perderán los cambios de este artículo.', confirmButtonText: 'Cerrar sin guardar', confirmButtonColor: '#dc2626' })).isConfirmed;
  const guardar = async () => {
    if (!f.nombre.trim()) return toast('warn', 'Escribe el nombre del artículo.');
    if (!f.categoria.trim()) return toast('warn', 'Elige la categoría.');
    if (f.stock_maximo && n(f.stock_maximo) > 0 && n(f.stock_maximo) < n(f.stock_minimo)) return toast('warn', 'El stock máximo no puede ser menor que el mínimo.');
    setOcupado(true);
    try { const r = await enviar<{ id: number; msg: string }>('guardar_articulo', { ...f, id: edita ? a!.id : 0 }); setSucio(false); onCerrar(); toast('ok', r.msg); alGuardar(r.id); }
    catch (x) { toast('error', err(x, 'No se pudo guardar.')); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="lg" icono="package" onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}
      titulo={edita ? 'Editar artículo' : pedido?.duplicar ? 'Duplicar artículo' : 'Nuevo artículo'} subtitulo="El stock solo cambia con entradas, salidas o conteos: así todo queda en el kardex."
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" type="submit" ocupado={ocupado}>Guardar</Boton></>}>
      <div className="iv-form">
        <fieldset><legend>Identificación</legend>
          <div className="ck-grid ck-grid--4">
            {campo('nombre', 'Nombre del artículo', { req: true, max: 200, ph: 'Ej.: Gel conductor para ultrasonido 5 L', span: true })}
            {campo('categoria', 'Categoría', { req: true, max: 60, ph: 'Elige o escribe', list: 'ivCatsL' })}
            <label className="ck-field"><span className="ck-label">Código</span><span className="iv-inbtn"><input className="ck-input" name="codigo" value={f.codigo} maxLength={30} placeholder="Automático"
              onChange={(ev) => poner('codigo', ev.target.value.toUpperCase())} /><BotonIcono icono="wand-sparkles" etiqueta="Sugerir código" onClick={sugerir} /></span>
              <span className="ck-hint">Vacío = el siguiente de la categoría</span></label>
            {campo('area', 'Área que lo usa', { max: 60, ph: 'Sonografía…', list: 'ivAreasL' })}{campo('unidad', 'Unidad', { max: 30, ph: 'unidad, caja…', list: 'ivUnidL' })}
            {campo('presentacion', 'Presentación', { max: 100, ph: 'Caja 100 · Frasco 100 ml' })}{campo('marca', 'Marca', { max: 100, ph: 'Opcional' })}
          </div>
        </fieldset>
        <fieldset><legend>Existencias y costo</legend>
          <div className="ck-grid ck-grid--4">
            {edita ? <div className="ck-field"><span className="ck-label">Existencia actual</span><b className="iv-actual">{cant(a!.stock_actual)} {a!.unidad}</b><span className="ck-hint">Cambia con entradas, salidas o conteo</span></div>
              : campo('stock_inicial', 'Existencia actual', { tipo: 'number', ph: '0', hint: 'Entra como «Inventario inicial»' })}
            {campo('stock_minimo', 'Stock mínimo', { tipo: 'number', ph: '0', hint: 'Por debajo, se avisa' })}{campo('stock_maximo', 'Stock máximo', { tipo: 'number', ph: 'Opcional', hint: 'Hasta aquí se sugiere comprar' })}
            {campo('costo_unitario', 'Costo unitario RD$', { tipo: 'number', ph: '0.00', dis: conStock, hint: conStock ? 'Lo fija el promedio de las compras' : 'Se promedia con cada compra' })}
          </div>
          <div className="iv-levels" style={{ ['--k' as string]: e.c }} aria-hidden="true"><span className="iv-nivel is-lg"><i style={{ width: `${nv}%`, background: e.c }} /></span><small>{e.l} · nivel {nv}%</small></div>
        </fieldset>
        <fieldset><legend>Almacén y trazabilidad</legend>
          <div className="ck-grid ck-grid--3">
            {campo('ubicacion', 'Ubicación', { max: 100, ph: 'Almacén · Estante B2', list: 'ivUbiL' })}{campo('proveedor', 'Proveedor habitual', { max: 150, ph: 'Opcional', list: 'ivProvL' })}
            <label className="ck-field"><span className="ck-label">Código de barras</span><span className="iv-inbtn"><input className="ck-input" name="codigo_barras" value={f.codigo_barras} maxLength={60} placeholder="Escanéalo aquí"
              onChange={(ev) => poner('codigo_barras', ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') ev.preventDefault(); }} />
              {hayCamara() && <BotonIcono icono="scan-barcode" etiqueta="Escanear con la cámara" onClick={() => setCam(true)} />}</span></label>
            {campo('lote', 'Lote', { max: 60, ph: 'Opcional', dis: conStock, hint: conStock ? 'Se registra en cada entrada' : undefined })}
            {campo('fecha_vencimiento', 'Vence', { tipo: 'date', dis: conStock, hint: conStock ? 'Se registra en cada entrada' : undefined })}
            <label className="ck-field"><span className="ck-label">Estatus</span><select className="ck-select" value={f.estatus} onChange={(ev) => poner('estatus', ev.target.value)}>
              <option value="activo">Activo</option><option value="inactivo">Inactivo</option><option value="descontinuado">Descontinuado</option></select></label>
          </div>
        </fieldset>
        <div className="ck-grid">
          <label className="ck-field"><span className="ck-label">Descripción</span><textarea className="ck-textarea" rows={2} value={f.descripcion} maxLength={2000} onChange={(ev) => poner('descripcion', ev.target.value)} /></label>
          <label className="ck-field"><span className="ck-label">Notas internas</span><textarea className="ck-textarea" rows={2} value={f.notas} maxLength={2000} onChange={(ev) => poner('notas', ev.target.value)} /></label>
        </div>
        {conStock && <p className="iv-aviso"><Icono n="info" /> Para corregir la existencia usa un <b>conteo físico</b> o una salida por merma o vencido: así queda el rastro en el kardex.</p>}
        <datalist id="ivCatsL">{op.categorias.map((x) => <option key={x} value={x} />)}</datalist><datalist id="ivAreasL">{op.areas.map((x) => <option key={x} value={x} />)}</datalist>
        <datalist id="ivUnidL">{op.unidades.map((x) => <option key={x} value={x} />)}</datalist><datalist id="ivUbiL">{op.ubicaciones.map((x) => <option key={x} value={x} />)}</datalist>
        <datalist id="ivProvL">{op.proveedores.map((x) => <option key={x} value={x} />)}</datalist>
      </div>
      <Escaner abierto={cam} onCerrar={() => setCam(false)} onCodigo={(c) => { setCam(false); poner('codigo_barras', c); toast('ok', `Código leído: ${c}`); }} />
    </Modal>
  );
}
