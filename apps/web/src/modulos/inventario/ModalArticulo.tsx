import { useEffect, useState } from 'react';
import { ESTADOS_INV, catInfo, estadoInv, nivelInv, type ArticuloInv, type OpcionesInv } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, CampoArea, Fecha, Icono, Modal, Seleccion, confirmar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ANCHO, CON_BOTON, FORM, NIVEL, NOTA, REJILLA_2, REJILLA_3, REJILLA_4, SECCION, SUB } from './clases';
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
  const [f, setF] = useState<Form>(VACIO), [errs, setErrs] = useState<Partial<Record<keyof Form, string>>>({}), [sucio, setSucio] = useState(false), [ocupado, setOcupado] = useState(false), [cam, setCam] = useState(false);
  const a = pedido?.a, edita = !!a && !pedido?.duplicar, conStock = edita && (a?.stock_actual ?? 0) > 0;
  useEffect(() => { if (pedido) { setF(a ? deArt(a, !!pedido.duplicar) : VACIO); setErrs({}); setSucio(false); } }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = (k: keyof Form, v: string) => { if (errs[k]) setErrs((x) => ({ ...x, [k]: undefined })); setF((x) => ({ ...x, [k]: v, ...(k === 'categoria' && !x.area && catInfo(v).area ? { area: catInfo(v).area } : {}) })); setSucio(true); };
  const sugerir = () => { if (!f.categoria.trim()) return toast('warn', 'Elige primero la categoría.'); void codigo(f.categoria).then((r) => poner('codigo', r.codigo)).catch((e: Error) => toast('error', e.message)); };
  const campo = (k: keyof Form, l: string, o: { req?: boolean; max?: number; ph?: string; list?: string; tipo?: string; hint?: string; dis?: boolean; span?: boolean } = {}) => (
    <Campo className={o.span ? ANCHO : undefined} etiqueta={l} obligatorio={o.req} ayuda={o.hint} error={errs[k]} name={k} type={o.tipo ?? 'text'} value={f[k]} maxLength={o.max} placeholder={o.ph} list={o.list} disabled={o.dis}
      min={o.tipo === 'number' ? 0 : undefined} step={o.tipo === 'number' ? '0.01' : undefined} inputMode={o.tipo === 'number' ? 'decimal' : undefined} onChange={(e) => poner(k, e.target.value)} />);
  const grupo = (t: string) => <legend className={cn(SECCION, 'mb-4 p-0')}>{t}</legend>;
  const n = (v: string) => Number(v) || 0;
  const vista = { stock_actual: edita ? a!.stock_actual : n(f.stock_inicial), stock_minimo: n(f.stock_minimo), stock_maximo: f.stock_maximo ? n(f.stock_maximo) : null, entradas_total: 1, stock_inicial: 1 };
  const e = ESTADOS_INV[estadoInv(vista, op.ajustes.factor)], nv = nivelInv(vista);
  const antesDeCerrar = async () => !sucio || (await confirmar({ title: '¿Cerrar sin guardar?', text: 'Se perderán los cambios de este artículo.', confirmButtonText: 'Cerrar sin guardar', confirmButtonColor: '#dc2626' })).isConfirmed;
  const guardar = async () => {
    // M3: cada error en su campo y el foco al primero (antes era un aviso suelto)
    const e: Partial<Record<keyof Form, string>> = {};
    if (!f.nombre.trim()) e.nombre = 'Escribe el nombre del artículo.';
    if (!f.categoria.trim()) e.categoria = 'Elige o escribe la categoría.';
    if (f.stock_maximo && n(f.stock_maximo) > 0 && n(f.stock_maximo) < n(f.stock_minimo)) e.stock_maximo = 'No puede ser menor que el mínimo.';
    setErrs(e);
    const primero = Object.keys(e)[0];
    if (primero) { document.querySelector<HTMLInputElement>(`[name="${primero}"]`)?.focus(); return; }
    setOcupado(true);
    try { const r = await enviar<{ id: number; msg: string }>('guardar_articulo', { ...f, id: edita ? a!.id : 0 }); setSucio(false); onCerrar(); toast('ok', r.msg); alGuardar(r.id); }
    catch (x) { toast('error', err(x, 'No se pudo guardar.')); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="lg" icono="package" onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}
      titulo={edita ? 'Editar artículo' : pedido?.duplicar ? 'Duplicar artículo' : 'Nuevo artículo'} subtitulo="El stock solo cambia con entradas, salidas o conteos: así todo queda en el kardex."
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" type="submit" ocupado={ocupado}>Guardar</Boton></>}>
      <div className={FORM}>
        <fieldset className="m-0 border-0 p-0">{grupo('Identificación')}
          <div className={REJILLA_4}>
            {campo('nombre', 'Nombre del artículo', { req: true, max: 200, ph: 'Ej.: Gel conductor para ultrasonido 5 L', span: true })}
            {campo('categoria', 'Categoría', { req: true, max: 60, ph: 'Elige o escribe', list: 'ivCatsL' })}
            <div className={CON_BOTON}><Campo etiqueta="Código" name="codigo" value={f.codigo} maxLength={30} placeholder="Automático" ayuda="Vacío = el siguiente de la categoría"
              onChange={(ev) => poner('codigo', ev.target.value.toUpperCase())} /><BotonIcono icono="wand-sparkles" etiqueta="Sugerir código" onClick={sugerir} /></div>
            {campo('area', 'Área que lo usa', { max: 60, ph: 'Sonografía…', list: 'ivAreasL' })}{campo('unidad', 'Unidad', { max: 30, ph: 'unidad, caja…', list: 'ivUnidL' })}
            {campo('presentacion', 'Presentación', { max: 100, ph: 'Caja 100 · Frasco 100 ml' })}{campo('marca', 'Marca', { max: 100, ph: 'Opcional' })}
          </div>
        </fieldset>
        <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">{grupo('Existencias y costo')}
          <div className={REJILLA_4}>
            {edita ? <div className="grid content-start gap-1"><span className="text-sm font-medium">Existencia actual</span><b className="py-2 text-lg tabular-nums">{cant(a!.stock_actual)} {a!.unidad}</b><span className={SUB}>Cambia con entradas, salidas o conteo</span></div>
              : campo('stock_inicial', 'Existencia actual', { tipo: 'number', ph: '0', hint: 'Entra como «Inventario inicial»' })}
            {campo('stock_minimo', 'Stock mínimo', { tipo: 'number', ph: '0', hint: 'Por debajo, se avisa' })}{campo('stock_maximo', 'Stock máximo', { tipo: 'number', ph: 'Opcional', hint: 'Hasta aquí se sugiere comprar' })}
            {campo('costo_unitario', 'Costo unitario RD$', { tipo: 'number', ph: '0.00', dis: conStock, hint: conStock ? 'Lo fija el promedio de las compras' : 'Se promedia con cada compra' })}
          </div>
          <div className="flex items-center gap-2" style={{ ['--k' as string]: e.c }} aria-hidden="true"><span className={cn(NIVEL, 'm-0 h-2 max-w-none flex-1')}><i style={{ width: `${nv}%` }} /></span><small className={cn(SUB, 'whitespace-nowrap')}>{e.l} · nivel {nv}%</small></div>
        </fieldset>
        <fieldset className="m-0 border-0 p-0">{grupo('Almacén y trazabilidad')}
          <div className={REJILLA_3}>
            {campo('ubicacion', 'Ubicación', { max: 100, ph: 'Almacén · Estante B2', list: 'ivUbiL' })}{campo('proveedor', 'Proveedor habitual', { max: 150, ph: 'Opcional', list: 'ivProvL' })}
            <div className={CON_BOTON}><Campo etiqueta="Código de barras" name="codigo_barras" value={f.codigo_barras} maxLength={60} placeholder="Escanéalo aquí"
              onChange={(ev) => poner('codigo_barras', ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') ev.preventDefault(); }} />
              {hayCamara() && <BotonIcono icono="scan-barcode" etiqueta="Escanear con la cámara" onClick={() => setCam(true)} />}</div>
            {campo('lote', 'Lote', { max: 60, ph: 'Opcional', dis: conStock, hint: conStock ? 'Se registra en cada entrada' : undefined })}
            {conStock ? campo('fecha_vencimiento', 'Vence', { tipo: 'date', dis: true, hint: 'Se registra en cada entrada' })
              : <Fecha etiqueta="Vence" valor={f.fecha_vencimiento} onCambiar={(v) => poner('fecha_vencimiento', v)} />}
            <Seleccion etiqueta="Estatus" valor={f.estatus} onCambiar={(v) => poner('estatus', v)}
              opciones={[{ valor: 'activo', etiqueta: 'Activo' }, { valor: 'inactivo', etiqueta: 'Inactivo' }, { valor: 'descontinuado', etiqueta: 'Descontinuado' }]} />
          </div>
        </fieldset>
        <div className={REJILLA_2}>
          <CampoArea etiqueta="Descripción" rows={2} value={f.descripcion} maxLength={2000} contador="cerca" onChange={(ev) => poner('descripcion', ev.target.value)} />
          <CampoArea etiqueta="Notas internas" rows={2} value={f.notas} maxLength={2000} contador="cerca" onChange={(ev) => poner('notas', ev.target.value)} />
        </div>
        {conStock && <p className={NOTA}><Icono n="info" /> <span>Para corregir la existencia usa un <b>conteo físico</b> o una salida por merma o vencido: así queda el rastro en el kardex.</span></p>}
        <datalist id="ivCatsL">{op.categorias.map((x) => <option key={x} value={x} />)}</datalist><datalist id="ivAreasL">{op.areas.map((x) => <option key={x} value={x} />)}</datalist>
        <datalist id="ivUnidL">{op.unidades.map((x) => <option key={x} value={x} />)}</datalist><datalist id="ivUbiL">{op.ubicaciones.map((x) => <option key={x} value={x} />)}</datalist>
        <datalist id="ivProvL">{op.proveedores.map((x) => <option key={x} value={x} />)}</datalist>
      </div>
      <Escaner abierto={cam} onCerrar={() => setCam(false)} onCodigo={(c) => { setCam(false); poner('codigo_barras', c); toast('ok', `Código leído: ${c}`); }} />
    </Modal>
  );
}
