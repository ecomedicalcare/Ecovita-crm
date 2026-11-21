import { useState } from 'react';
import type { CategoriaPacs, DatosPlantillasPacs } from '@ecovita/shared';
import { Boton, Icono, Modal, confirmar, toast } from '@/kit';
import * as api from '../api';
import { COLORES } from './util';

/**
 * Categorías de la modalidad (crear, renombrar, cambiar color y eliminar). Cada categoría muestra cuántos tipos de
 * estudio tiene; los estudios se clasifican desde la cabecera de su grupo en la lista. Eliminar deja sus estudios sin categoría.
 */
interface P { d: DatosPlantillasPacs; modalidad: string; onCerrar: () => void; cambio: () => void }
const error = (e: unknown) => toast('error', e instanceof Error ? e.message : String(e));

function Fila({ c, n, cambio }: { c: Partial<CategoriaPacs>; n: number; cambio: () => void }) {
  const [nombre, setNombre] = useState(c.nombre ?? ''), [color, setColor] = useState(c.color ?? COLORES[0]!), [ocupado, setOcupado] = useState(false);
  const nueva = !c.id, cambiado = nueva ? !!nombre.trim() : nombre.trim() !== c.nombre || color !== c.color;
  const guardar = async () => {
    setOcupado(true);
    try { const r = await api.enviar('guardar_categoria', { id: c.id ?? 0, modalidad: c.modalidad, nombre, color }); toast('ok', r.msg ?? 'Guardado'); if (nueva) setNombre(''); cambio(); }
    catch (e) { error(e); } finally { setOcupado(false); }
  };
  const eliminar = async () => {
    const r = await confirmar({ title: '¿Eliminar la categoría?', text: `«${c.nombre}»: ${n ? `sus ${n} estudios quedarán sin categoría.` : 'no tiene estudios.'} Las plantillas no se tocan.`, confirmButtonText: 'Eliminar' });
    if (!r.isConfirmed) return;
    try { const x = await api.enviar('eliminar_categoria', { id: c.id }); toast('ok', x.msg ?? 'Eliminada'); cambio(); } catch (e) { error(e); }
  };
  return (
    <li className={`pxp-catfila${nueva ? ' is-nueva' : ''}`} style={{ ['--cc' as string]: color }}>
      <div className="pxp-catfila__col" role="group" aria-label="Color">{COLORES.map((x) => <button key={x} type="button" className={`pxp-colbtn${x === color ? ' is-on' : ''}`}
        style={{ ['--cc' as string]: x }} aria-label={`Color ${x}`} aria-pressed={x === color} onClick={() => setColor(x)} />)}</div>
      <input className="ck-input" maxLength={60} value={nombre} placeholder={nueva ? 'Nueva categoría (ej.: Doppler)' : ''} aria-label="Nombre de la categoría"
        onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && cambiado) void guardar(); }} />
      {!nueva && <span className="pxp-catfila__n" title="Tipos de estudio en esta categoría">{n}</span>}
      <Boton variante={nueva ? 'primary' : 'soft'} tamano="sm" icono={nueva ? 'plus' : 'check'} disabled={!cambiado} ocupado={ocupado} onClick={() => void guardar()}>{nueva ? 'Crear' : 'Guardar'}</Boton>
      {!nueva && <button type="button" className="ck-iconbtn ck-iconbtn--danger" aria-label={`Eliminar ${c.nombre}`} onClick={() => void eliminar()}><Icono n="trash-2" /></button>}
    </li>
  );
}

export function Categorias({ d, modalidad, onCerrar, cambio }: P) {
  const cats = d.categorias.filter((c) => c.modalidad === modalidad), usos = Object.values(d.tipoCat[modalidad] ?? {});
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Categorías de ${modalidad}`} subtitulo="Agrupan los tipos de estudio (ej.: Sonografías de rutina, Doppler). La categoría de cada estudio se elige en su grupo de la lista."
      icono="folder-tree" pie={<Boton onClick={onCerrar}>Listo</Boton>}>
      <ul className="pxp-cats">
        {cats.map((c) => <Fila key={`${c.id}-${c.nombre}-${c.color}`} c={c} n={usos.filter((x) => x === c.id).length} cambio={cambio} />)}
        <Fila key={`nueva-${cats.length}`} c={{ modalidad, color: COLORES[cats.length % COLORES.length] }} n={0} cambio={cambio} />
      </ul>
      {!cats.length && <p className="ck-muted pxp-cats__vacio">Todavía no hay categorías en esta modalidad.</p>}
    </Modal>
  );
}
