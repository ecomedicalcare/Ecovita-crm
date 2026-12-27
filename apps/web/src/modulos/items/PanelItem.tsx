import type { ReactNode } from 'react';
import type { ItemDet, OpcionesItems } from '@ecovita/shared';
import { totalItem } from '@ecovita/shared';
import { Boton, Cargando, Codigo, Icono, Panel } from '@/kit';
import { Pares, SeccionPanel } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { TEXTO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { claveItem, imgDe, item } from './api';
import { NivelStock } from './NivelStock';
import { CIFRA, COLOR_TIPO, ROTULO, SUB } from './clases';
import { NIVEL, conStock, faltaStock, hace, margen, nivel, num, rd } from './util';

/** Ficha del ítem en el panel lateral: precio y total al paciente, agenda, inventario, clasificación, codificación, cuentas y descripción. */
interface Props { id: number | null; op: OpcionesItems | undefined; onCerrar: () => void; editar: (id: number) => void; estatus: (it: ItemDet) => void; eliminar: (it: ItemDet) => void;
  pdf: (id: number, descargar: boolean) => void }
const vacio = (v: ReactNode) => v || <span className="text-muted-foreground">—</span>;
const pares = (xs: [string, ReactNode][]) => <Pares items={xs.map(([clave, v]) => ({ clave, valor: vacio(v) }))} />;

export function PanelItem({ id, op, onCerrar, editar, estatus, eliminar, pdf }: Props) {
  const { datos, error } = useConsulta(id ? claveItem(id) : '', () => item(id!), { activa: !!id });
  const it = datos && datos.id === id ? datos : null, prod = it?.tipo_item === 'producto', src = imgDe(it?.imagen ?? null);
  const color = COLOR_TIPO[prod ? 'producto' : 'servicio'];
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} antetitulo={it ? (prod ? 'Producto' : 'Servicio') : 'Ficha del ítem'} iconoAntetitulo={prod ? 'package' : 'stethoscope'}
      nombre={it ? <span className="flex min-w-0 items-center gap-4">
        <span className="grid size-12 flex-none place-items-center overflow-hidden rounded-full border-2 border-card bg-k/12 text-k shadow-md ring-1 ring-border [&>svg]:size-6" style={{ ['--k' as string]: color }} title={src ? 'Foto del ítem' : 'Sin foto'}>
          {src ? <img className="size-full object-cover" src={src} alt="" /> : <Icono n={prod ? 'package' : 'stethoscope'} />}</span><span className="min-w-0">{it.nombre}</span></span> : error ? 'No se pudo abrir el ítem' : 'Cargando…'}
      meta={it && <span className="inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Codigo>{it.codigo}</Codigo>
        <Insignia tono={it.estatus === 'activo' ? 'ok' : 'neutro'}>{it.estatus === 'activo' ? 'Activo' : 'Inactivo'}</Insignia>
        {it.actualizado_en && <span className="inline-flex items-center gap-1 [&>svg]:size-3.5"><Icono n="history" /> Editado {hace(it.actualizado_en)}</span>}</span>}
      pie={it && <>
        {op?.perm.editar && <Boton variante="primary" icono="pencil" onClick={() => editar(it.id)}>Editar</Boton>}
        <Boton variante="ghost" icono="download" onClick={() => pdf(it.id, true)}>Ficha PDF</Boton>
        {op?.perm.editar && <>
        <Boton variante="ghost" icono={it.estatus === 'activo' ? 'eye-off' : 'eye'} onClick={() => estatus(it)}>{it.estatus === 'activo' ? 'Desactivar' : 'Activar'}</Boton>
        <Boton variante="danger-ghost" icono="trash-2" onClick={() => eliminar(it)}>Eliminar</Boton></>}</>}>
      {!it ? (error ? <p className="m-0 text-sm text-muted-foreground">{error}</p> : <Cargando />) : (
        <div className="grid gap-6">
          {src && <div className="grid max-h-60 place-items-center overflow-hidden rounded-2xl border border-border bg-muted"><img className="block max-h-60 w-full object-contain" src={src} alt="" /></div>}
          <SeccionPanel titulo="Precio" icono="badge-dollar-sign">
            <div className="grid grid-cols-3 gap-2 max-xs:grid-cols-1">
              <div className={CIFRA}><span className={ROTULO}>Precio</span><b>{it.precio > 0 ? rd(it.precio) : 'Sin precio'}</b></div>
              <div className={CIFRA}><span className={ROTULO}>ITBIS</span><b>{it.itbis_pct > 0 ? `${num(it.itbis_pct)} %` : 'Exento'}</b></div>
              <div className={cn(CIFRA, 'bg-primary/12')}><span className={ROTULO}>Al paciente</span><b className="text-primary dark:text-primary-claro">{rd(totalItem(it.precio, it.itbis_pct))}</b></div></div>
            {!prod && <p className={cn(SUB, 'm-0 inline-flex items-center gap-1 text-sm [&>svg]:size-4')}><Icono n="clock" /> Ocupa <b className="text-foreground">{it.duracion_minutos} min</b> en la agenda</p>}
          </SeccionPanel>
          {prod && conStock(it) && <Inventario it={it} />}
          <SeccionPanel titulo="Clasificación" icono="folder-tree">{pares([['Categoría', it.categoria], ['Subcategoría', it.subcategoria], ['Unidad', it.unidad], ['Marca', it.marca]])}</SeccionPanel>
          <SeccionPanel titulo="Codificación" icono="scan-barcode">{pares([['SKU', it.sku], ['Código de barra', it.codigo_barra], ['Referencia', it.referencia], ['Código interno', it.codigo]])}</SeccionPanel>
          {(it.cuenta_compra || it.cuenta_venta || it.cuenta_costo) && <SeccionPanel titulo="Contabilidad" icono="landmark">
            {pares(([['Cuenta de compra', it.cuenta_compra], ['Cuenta de venta', it.cuenta_venta], ['Cuenta de costo', it.cuenta_costo]] as [string, string | null][]).filter(([, v]) => v))}</SeccionPanel>}
          {it.descripcion && <SeccionPanel titulo="Descripción" icono="file-text"><p className="m-0 text-sm whitespace-pre-line">{it.descripcion}</p></SeccionPanel>}
        </div>)}
    </Panel>
  );
}

function Inventario({ it }: { it: ItemDet }) {
  const nv = NIVEL[nivel(it)], m = margen(it.precio, it.costo_promedio);
  return (
    <SeccionPanel titulo="Inventario" icono="boxes">
      <div className="flex flex-wrap items-baseline gap-2"><b className={cn('text-2xl tabular-nums', TEXTO[nv.tono])}>{num(it.stock_actual)}</b>
        <span className="text-sm">{it.unidad_abrev || it.unidad || 'und.'} en existencia</span><Insignia tono={nv.tono}>{nv.l}</Insignia></div>
      <div className="grid gap-1"><NivelStock it={it} barra /><small className={SUB}>{faltaStock(it)}</small></div>
      {pares([['Stock mínimo', num(it.stock_minimo)], ['Costo promedio', it.costo_promedio ? rd(it.costo_promedio) : ''], ['Valor en existencia', rd(it.stock_actual * it.costo_promedio)], ['Margen sobre el precio', m === null ? '' : `${m} %`]])}
    </SeccionPanel>
  );
}
