import type { OpcionesItems } from '@ecovita/shared';
import { codigoItm, totalItem } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { imgDe } from '../api';
import { margen, num, rd } from '../util';
import type { FormItem } from './estado';

/** Vista previa en vivo (it-prev del CRM): código, nombre, etiquetas, precio al paciente con desglose, agenda o stock y los botones. */
interface Props { f: FormItem; op: OpcionesItems; numero: number; sucio: boolean; ocupado: boolean; cancelar: () => void; otro: () => void }

export function VistaItem({ f, op, numero, sucio, ocupado, cancelar, otro }: Props) {
  const p = Number(f.precio) || 0, it = Number(f.itbis_pct) || 0, prod = f.tipo_item === 'producto', src = f.quitar_imagen ? null : imgDe(f.imagen);
  const cat = op.categorias.find((c) => c.id === f.categoria_id)?.nombre, sub = op.subcategorias.find((s) => s.id === f.subcategoria_id)?.nombre;
  const uni = op.unidades.find((u) => u.id === f.unidad_id), inv = prod && !!uni?.es_inventariable, m = margen(p, Number(f.costo_promedio) || 0);
  return (
    <aside className="it-form__side"><div className="ck-card it-prev">
      <div className={`it-prev__img is-${f.tipo_item}`}>{src ? <img src={src} alt="" /> : <Icono n={prod ? 'package' : 'stethoscope'} />}</div>
      <div className="it-prev__cod"><span className="ck-code">{codigoItm(numero)}</span>{!f.id && <small className="ck-muted" title="El número definitivo se asigna al guardar"> aprox.</small>}</div>
      <div className="it-prev__nombre">{f.nombre.trim() || (prod ? 'Nombre del producto' : 'Nombre del servicio')}</div>
      <div className="it-prev__tags"><span className="ck-tag">{prod ? 'Producto' : 'Servicio'}</span>{cat && <span className="ck-tag">{cat}{sub ? ` › ${sub}` : ''}</span>}
        {f.estatus === 'inactivo' && <span className="ck-tag ck-tag--warn">Inactivo</span>}</div>
      <div className="it-prev__precio"><span className="ck-lbl">Precio al paciente</span><b>{rd(totalItem(p, it))}</b>
        <small>{it > 0 ? `${rd(p)} + ITBIS ${num(it)} %` : p > 0 ? 'Exento de ITBIS' : 'Sin precio'}</small></div>
      <div className="it-prev__extra">{inv ? <><Icono n="boxes" /> {num(Number(f.stock_actual) || 0)} {uni?.abreviatura || 'und.'} en existencia{m !== null && <> · margen {m} %</>}</>
        : !prod ? <><Icono n="clock" /> {Number(f.duracion_minutos) || 0} min en la agenda</> : <><Icono n="info" /> Sin control de stock (unidad no inventariable)</>}</div>
      <div className="it-prev__acts">
        <Boton type="submit" variante="primary" tamano="lg" icono="save" ocupado={ocupado}>Guardar ítem</Boton>
        {!f.id && <Boton variante="ghost" icono="copy-plus" disabled={ocupado} onClick={otro}>Guardar y crear otro</Boton>}
        <Boton variante="ghost" onClick={cancelar}>Cancelar</Boton>
      </div>
      {sucio && <p className="it-prev__sucio"><Icono n="circle-dot" /> Cambios sin guardar</p>}
    </div></aside>
  );
}
