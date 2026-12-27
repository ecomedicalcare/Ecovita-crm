import type { OpcionesItems } from '@ecovita/shared';
import { codigoItm, totalItem } from '@ecovita/shared';
import { Boton, Codigo, Icono, Tarjeta } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { TEXTO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { COLOR_TIPO, ROTULO, SUB } from '../clases';
import { imgDe } from '../api';
import { margen, num, rd } from '../util';
import type { FormItem } from './estado';

/** Vista previa en vivo: código, nombre, etiquetas, precio al paciente con desglose, agenda o stock y los botones. */
interface Props { f: FormItem; op: OpcionesItems; numero: number; sucio: boolean; ocupado: boolean; cancelar: () => void; otro: () => void }

export function VistaItem({ f, op, numero, sucio, ocupado, cancelar, otro }: Props) {
  const p = Number(f.precio) || 0, it = Number(f.itbis_pct) || 0, prod = f.tipo_item === 'producto', src = f.quitar_imagen ? null : imgDe(f.imagen);
  const cat = op.categorias.find((c) => c.id === f.categoria_id)?.nombre, sub = op.subcategorias.find((s) => s.id === f.subcategoria_id)?.nombre;
  const uni = op.unidades.find((u) => u.id === f.unidad_id), inv = prod && !!uni?.es_inventariable, m = margen(p, Number(f.costo_promedio) || 0);
  const color = COLOR_TIPO[prod ? 'producto' : 'servicio'];
  return (
    <aside className="lg:sticky lg:top-22"><Tarjeta libre clase="grid gap-4 p-4">
      <div className="grid aspect-16/10 place-items-center overflow-hidden rounded-md bg-k/10 text-k [&>svg]:size-10" style={{ ['--k' as string]: color }}>{src ? <img className="size-full object-cover" src={src} alt="" /> : <Icono n={prod ? 'package' : 'stethoscope'} />}</div>
      <div><Codigo>{codigoItm(numero)}</Codigo>{!f.id && <small className={SUB} title="El número definitivo se asigna al guardar"> aprox.</small>}</div>
      <div className="text-lg font-extrabold wrap-anywhere">{f.nombre.trim() || (prod ? 'Nombre del producto' : 'Nombre del servicio')}</div>
      <div className="flex flex-wrap gap-1"><Insignia color={color} icono={prod ? 'package' : 'stethoscope'}>{prod ? 'Producto' : 'Servicio'}</Insignia>{cat && <Insignia>{cat}{sub ? ` › ${sub}` : ''}</Insignia>}
        {f.estatus === 'inactivo' && <Insignia tono="aviso">Inactivo</Insignia>}</div>
      <div className="grid rounded-md bg-primary/10 p-4"><span className={ROTULO}>Precio al paciente</span><b className="text-2xl text-primary dark:text-primary-claro tabular-nums">{rd(totalItem(p, it))}</b>
        <small className={SUB}>{it > 0 ? `${rd(p)} + ITBIS ${num(it)} %` : p > 0 ? 'Exento de ITBIS' : 'Sin precio'}</small></div>
      <div className={cn(SUB, 'flex flex-wrap items-center gap-1 text-sm [&>svg]:size-3.5')}>{inv ? <><Icono n="boxes" /> {num(Number(f.stock_actual) || 0)} {uni?.abreviatura || 'und.'} en existencia{m !== null && <> · margen {m} %</>}</>
        : !prod ? <><Icono n="clock" /> {Number(f.duracion_minutos) || 0} min en la agenda</> : <><Icono n="info" /> Sin control de stock (unidad no inventariable)</>}</div>
      <div className="grid gap-2">
        <Boton type="submit" variante="primary" tamano="lg" icono="save" ocupado={ocupado}>Guardar ítem</Boton>
        {!f.id && <Boton variante="ghost" icono="copy-plus" disabled={ocupado} onClick={otro}>Guardar y crear otro</Boton>}
        <Boton variante="ghost" onClick={cancelar}>Cancelar</Boton>
      </div>
      {sucio && <p className={cn('m-0 inline-flex items-center gap-1 text-xs font-semibold [&>svg]:size-3.5', TEXTO.aviso)} role="status"><Icono n="circle-dot" /> Cambios sin guardar</p>}
    </Tarjeta></aside>
  );
}
