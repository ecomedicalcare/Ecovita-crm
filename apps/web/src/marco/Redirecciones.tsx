import { Navigate, useLocation } from 'react-router-dom';
import { TIPO_INDICACION_A_RUTA } from '@ecovita/shared';

/**
 * Redirecciones permanentes de las rutas viejas del menú (enlaces guardados, favoritos, accesos del CRM):
 *  · /indicaciones?tipo=… → /recetas o /ordenes?pestana=… según el tipo (sin tipo → /recetas). Se conservan el resto
 *    de los parámetros (paciente, «nueva», búsqueda…).
 *  · /documentos_legales y /documentos-legales → /medico-legales.
 *  · /conversaciones?ver=… → /comunicacion (1-ene-2027): los enlaces de las tareas y correos ya enviados siguen abriendo su conversación.
 * En una aplicación de una sola página «permanente» = reemplaza la entrada del historial (no queda la ruta vieja).
 */
export function RedirIndicaciones() {
  const { search } = useLocation();
  const q = new URLSearchParams(search);
  const destino = TIPO_INDICACION_A_RUTA[q.get('tipo') ?? ''] ?? '/recetas';
  q.delete('tipo');
  q.delete('vista');
  const [ruta, propia = ''] = destino.split('?');
  const todo = new URLSearchParams(propia);
  q.forEach((v, k) => todo.set(k, v));
  const s = todo.toString();
  return <Navigate to={`${ruta}${s ? `?${s}` : ''}`} replace />;
}

export function RedirMedicoLegales() {
  const { search } = useLocation();
  return <Navigate to={`/medico-legales${search}`} replace />;
}

export function RedirConversaciones() {
  const { search } = useLocation();
  return <Navigate to={`/comunicacion${search}`} replace />;
}
