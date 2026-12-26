import { useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { ContextoNota, OrigenNota } from '@ecovita/shared';
import { Boton, BotonEnlace, Cargando, Pagina, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { Cabecera } from './Cabecera';
import { Formulario } from './Formulario';
import { Lectura } from './Lectura';
import '@/estilos/modulos-propios.css';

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
  // Al volver a la pestaña los datos se piden otra vez y la «nota anterior» podía ser este mismo borrador: manda lo que se abrió
  const [creada, setCreada] = useState<{ k: string; codigo: string } | null>(null), foto = useRef<{ k: string; c: ContextoNota } | null>(null);
  const { datos: c, error, recargar } = useConsulta(k, () => api.contexto(base), { activa: !!(id || oid), frescoMs: 0 });
  const volver = <BotonEnlace variante="ghost" href={api.rutas.lista}>Volver a las notas</BotonEnlace>;
  if (!id && !oid) return <Pagina><Vacio icono="notebook-pen" titulo="Falta la evaluación o la consulta" detalle="Crea la nota desde «Nueva nota» en la lista." extra={volver} /></Pagina>;
  if (error && !c) return <Pagina><Vacio icono="circle-x" error titulo="No se pudo abrir la nota" detalle={error}
    extra={<div className="flex flex-wrap justify-center gap-2"><Boton variante="ghost" icono="rotate-ccw" onClick={() => void recargar()}>Reintentar</Boton>{volver}</div>} /></Pagina>;
  if (!c) return <Pagina><Cargando /></Pagina>;
  const n = c.nota, form = ((!n || n.estado === 'borrador') && c.perm.crear) || abierto.current === k;
  if (form) { abierto.current = k; if (foto.current?.k !== k) foto.current = { k, c }; }
  const f = form ? foto.current!.c : c, cab = f.nota ?? (creada?.k === k ? { codigo: creada.codigo, estado: 'borrador' as const } : null);
  if (!n && !c.origen_abierto && abierto.current !== k) return <Pagina><Vacio icono="lock" titulo={c.origen.origen === 'evaluacion' ? 'La evaluación todavía no está finalizada' : 'La consulta todavía no está cerrada'}
    detalle="La nota de evolución sigue a una evaluación finalizada o a una consulta cerrada." extra={volver} /></Pagina>;
  return (
    <Pagina>
      {form ? <><Cabecera o={f.origen} nota={cab} titulo={cab ? 'Editar nota de evolución' : 'Nueva nota de evolución'} />
        <Formulario key={k} c={f} creada={(codigo) => setCreada({ k, codigo })} firmada={() => setVisita(Date.now())} /></>
        : n ? <Lectura c={c} clave={k} /> : <Vacio icono="lock" titulo="No tienes permiso para crear notas" extra={volver} />}
    </Pagina>
  );
}
