import { useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ESTADOS_NOTA, type OrigenNota } from '@ecovita/shared';
import { Icono, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { Cabecera } from './Cabecera';
import { Formulario } from './Formulario';
import { Lectura } from './Lectura';
import '../notas.css';
import '../notas-2.css';
import './nota.css';

/**
 * Una nota (/notas-evolucion/:id) o una nueva (/notas-evolucion/nueva?evaluacion= | ?consulta=): el borrador se abre en el
 * formulario si se puede crear; firmada o anulada, en lectura.
 *
 * Cada visita pide los datos de nuevo (`visita` va en la clave): con lo guardado en memoria, un borrador recién guardado se
 * abría con el texto viejo y el siguiente guardado borraba lo nuevo (25-dic-2026). Y con el formulario abierto manda lo
 * escrito: si otra persona firma la nota, no se cambia la pantalla; lo dice al guardar.
 */
export default function PaginaNota() {
  const { id: idp } = useParams(), [sp] = useSearchParams();
  const id = Number(idp) || 0, origen: OrigenNota = sp.has('consulta') ? 'consulta' : 'evaluacion', oid = Number(sp.get(origen)) || 0;
  const [visita, setVisita] = useState(() => Date.now()), base = api.claveContexto(id, origen, oid), k = `${base}#${visita}`, abierto = useRef('');
  const { datos: c, error } = useConsulta(k, () => api.contexto(base), { activa: !!(id || oid), frescoMs: 0 });
  if (!id && !oid) return <div className="ck-page"><Vacio icono="notebook-pen" titulo="Falta la evaluación o la consulta" detalle="Crea la nota desde «Nueva nota» en la lista." /></div>;
  if (error) return <div className="ck-page"><Vacio icono="triangle-alert" error titulo="No se pudo abrir la nota" detalle={error} /></div>;
  if (!c) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const n = c.nota, form = ((!n || n.estado === 'borrador') && c.perm.crear) || abierto.current === k;
  if (form) abierto.current = k;
  if (!n && !c.origen_abierto && abierto.current !== k) return <div className="ck-page"><Vacio icono="lock" titulo={c.origen.origen === 'evaluacion' ? 'La evaluación todavía no está finalizada' : 'La consulta todavía no está cerrada'}
    detalle="Las notas de evolución siguen a una evaluación finalizada o a una consulta vigente." /></div>;
  const est = n ? ESTADOS_NOTA[n.estado] : null;
  return (
    <div className="ck-page ck-apilado nt-page">
      <Cabecera o={c.origen} ico={form ? 'pencil' : 'file-text'} titulo={!n ? 'Nueva nota de evolución' : form ? 'Editar nota de evolución' : 'Nota de evolución'}
        nota={n && est && <span className="nt-ctx__c"><Icono n="file-text" /> <b>{n.codigo}</b> <span className={`ck-tag ck-tag--${est.tono}`}><Icono n={est.ico} /> {est.t}</span></span>} />
      {form ? <Formulario key={k} c={c} firmada={() => setVisita(Date.now())} /> : n ? <Lectura c={c} clave={k} /> : <Vacio icono="lock" titulo="No tienes permiso para crear notas" />}
    </div>
  );
}
