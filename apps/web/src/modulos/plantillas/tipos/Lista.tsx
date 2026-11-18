import { useState } from 'react';
import { Boton, BotonIcono, Icono } from '@/kit';
import type { Borrador, PlantillaB } from '../useBorrador';

/**
 * Lista de plantillas (cfgImplLista / cfgImplSis del CRM): las editables se ordenan arrastrando (mouse) o con las
 * flechas ↑ ↓ (táctil y teclado); Receta y General quedan abajo, «Del sistema». Cada una dice su uso del mes.
 */
export function ListaTipos({ b, uso }: { b: Borrador; uso: Record<string, number> }) {
  const [arr, setArr] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const editables = b.pls.filter((p) => !p.borrar && p.tipo !== 'sistema'), sistema = b.pls.filter((p) => !p.borrar && p.tipo === 'sistema');
  const fila = (p: PlantillaB, i: number, n: number) => {
    const sis = p.tipo === 'sistema', u = uso[p.clave] ?? 0;
    return (
      <li key={p.uid} className={`pl-it${p.uid === b.actual?.uid ? ' is-sel' : ''}${p.activo ? '' : ' is-off'}${sobre === p.uid ? ' is-over' : ''}${arr === p.uid ? ' is-drag' : ''}`}
        style={{ ['--k' as string]: p.color }} draggable={!sis}
        onDragStart={(e) => { setArr(p.uid); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.uid); }}
        onDragEnd={() => { setArr(null); setSobre(null); }}
        onDragOver={(e) => { if (!arr || sis) return; e.preventDefault(); setSobre(p.uid === arr ? null : p.uid); }}
        onDrop={(e) => { e.preventDefault(); if (arr && !sis) b.soltar(arr, p.uid); setArr(null); setSobre(null); }}>
        <button type="button" className="pl-it__btn" aria-pressed={p.uid === b.actual?.uid} onClick={() => b.setSel(p.uid)}>
          {!sis && <span className="pl-it__grip" aria-hidden="true"><Icono n="grip-vertical" /></span>}
          <span className="pl-it__sym">{p.simbolo}</span>
          <span className="pl-it__t"><b>{p.tipo === 'propia' && p.icono ? `${p.icono} ` : ''}{p.nombre || 'Sin nombre'}</b>
            <small>{p.activo ? (u ? `${u} este mes` : 'sin uso este mes') : 'apagada'}{p.tipo === 'propia' ? ' · propia' : ''}{p.ambito === 'ordenes' ? ' · Órdenes' : ''}</small></span>
        </button>
        {!sis && <span className="pl-it__mv">
          <BotonIcono icono="chevron-up" etiqueta={`Subir ${p.nombre}`} disabled={i === 0} onClick={() => b.mover(p.uid, -1)} />
          <BotonIcono icono="chevron-down" etiqueta={`Bajar ${p.nombre}`} disabled={i === n - 1} onClick={() => b.mover(p.uid, 1)} />
        </span>}
      </li>);
  };
  return (
    <nav className="pl-lista" aria-label="Plantillas">
      <div className="pl-lista__cab"><b>Documentos</b><Boton variante="primary" tamano="sm" icono="plus" onClick={b.nueva}>Nueva</Boton></div>
      <ol className="pl-items">{editables.length ? editables.map((p, i) => fila(p, i, editables.length)) : <li className="pl-vacio">Sin plantillas</li>}</ol>
      <div className="pl-sis"><Icono n="lock" /> Del sistema</div>
      <ol className="pl-items">{sistema.map((p, i) => fila(p, i, sistema.length))}</ol>
      <p className="pl-tip"><Icono n="grip-vertical" /> Arrastra (o usa las flechas) para cambiar el orden de las pestañas al emitir.</p>
    </nav>
  );
}
