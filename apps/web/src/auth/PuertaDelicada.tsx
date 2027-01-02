import { lazy, Suspense, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { delicadoDeWeb } from '@ecovita/shared';
import { useAuth } from './AuthContext';

// Solo bajan cuando hacen falta: casi todo el tiempo la sesión ya puso su segundo paso
const PuertaCerrada = lazy(() => import('./PuertaCerrada').then((m) => ({ default: m.PuertaCerrada })));
const AvisoPlazo = lazy(() => import('./AvisoPlazo').then((m) => ({ default: m.AvisoPlazo })));

/**
 * Módulos delicados (Carlos, 1-ene-2027): antes de montar la pantalla, y de que pida un solo dato, comprueba que esta sesión
 * puso su segundo paso. Si falta, enseña la tarjeta que pide el código o que invita a activarlo; el resto de Ecognia sigue
 * igual. La API lo exige por su cuenta (acceso/delicados.ts). Mientras corre el plazo solo sale el aviso con los días que
 * quedan: a los administradores en todas partes, a los demás en los módulos delicados.
 */
export function PuertaDelicada({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const d = useAuth().usuario?.pasos.dosPasos, m = delicadoDeWeb(pathname);
  if (m && (d?.estado === 'codigo' || d?.estado === 'activar')) {
    return <Suspense fallback={null}><PuertaCerrada modulo={m.titulo} falta={d.estado} /></Suspense>;
  }
  const avisar = d?.estado === 'plazo' && (m || d.alEntrar) && pathname !== '/perfil';
  return <>{avisar && <Suspense fallback={null}><AvisoPlazo dias={d.dias ?? 1} modulo={d.alEntrar ? undefined : m?.titulo} /></Suspense>}{children}</>;
}
