import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import type { DatosPerfil } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Cargando, Pagina, PestanasGoo, Vacio, type PestanaGoo } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { leerPerfil } from './api';
import { Cabecera } from './Cabecera';
import { MisDatos } from './MisDatos';
import { Resumen } from './Resumen';
import { useAccion } from './useAccion';

/**
 * Mi perfil = perfil.php (tu propio perfil), reestructurado en pestañas del kit: Resumen · Mis datos · Seguridad ·
 * Actividad · Avisos. El perfil de otra persona (superadmin, con Permisos) es admin/PaginaUsuario (/perfil/:id). Ficha: docs/modulos/perfil.md.
 * Si el rol exige la verificación en dos pasos y falta, el login trae aquí (?configurar_2fa=1#security).
 */
// Seguridad y Actividad (gráficas, llaves, historial) son trozos aparte: el resumen abre sin cargarlos (M4, 26-dic-2026)
const Seguridad = lazy(() => import('./seguridad/Seguridad').then((m) => ({ default: m.Seguridad })));
const Actividad = lazy(() => import('./actividad/Actividad').then((m) => ({ default: m.Actividad })));
const MisAvisos = lazy(() => import('./avisos/MisAvisos').then((m) => ({ default: m.MisAvisos })));
const precargarResto = () => { void import('./seguridad/Seguridad'); void import('./actividad/Actividad'); void import('./avisos/MisAvisos'); };
const ACENTO = 'var(--ck-acc)';
const PESTANAS: PestanaGoo[] = [
  { valor: 'resumen', etiqueta: 'Resumen', icono: 'layout-dashboard', color: ACENTO },
  { valor: 'datos', etiqueta: 'Mis datos', icono: 'user-round-pen', color: '#0891b2' },
  { valor: 'seguridad', etiqueta: 'Seguridad', icono: 'shield-check', color: '#7c3aed' },
  { valor: 'actividad', etiqueta: 'Actividad', icono: 'activity', color: '#d97706' },
  // av-1 (30-dic-2026): qué avisos al celular recibe cada persona
  { valor: 'avisos', etiqueta: 'Avisos', icono: 'bell-ring', color: '#0891b2' },
];

export function PaginaPerfil() {
  const { usuario } = useAuth();
  const { hash, key } = useLocation();
  const [params] = useSearchParams();
  const forzar2fa = params.get('configurar_2fa') === '1' || !!usuario?.pasos.configurar2fa;
  const inicial = params.get('tab') ?? (forzar2fa || hash === '#security' ? 'seguridad' : 'resumen');
  const [tab, setTab] = useState(PESTANAS.some((p) => p.valor === inicial) ? inicial : 'resumen');
  // map-4: el menú propio de la vista Aplicaciones cambia ?tab= sin salir de la página
  useEffect(() => { const t = params.get('tab'); if (t && PESTANAS.some((p) => p.valor === t)) setTab(t); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // Lo ya visto aparece al instante; después de una acción se vuelve a pedir todo lo del perfil
  const { datos: d, error } = useConsulta<DatosPerfil>('/api/perfil', () => leerPerfil());
  const recargar = useCallback(() => invalidar('/api/perfil'), []);
  const accion = useAccion(recargar);

  // Enlaces del CRM → /perfil/X (solo superadministrador; la ruta lo exige)
  const ajeno = params.get('id');
  if (ajeno && Number(ajeno) !== usuario?.id && usuario?.rol === 'superadmin') return <Navigate to={`/perfil/${ajeno}`} replace />;
  if (error && !d) return <Vacio icono="user-x" titulo="No se pudo cargar tu perfil" detalle={error} error />;
  if (!d) return <Pagina clase="min-h-0 p-0"><Cargando /></Pagina>;

  return (
    <Pagina clase="min-h-0 p-0">
      <Cabecera d={d} />
      <div onPointerEnter={precargarResto} onFocus={precargarResto}>
      <PestanasGoo
        pestanas={PESTANAS}
        activa={tab}
        onCambiar={setTab}
        url="tab"
        etiqueta="Secciones de tu perfil"
        paneles={{
          resumen: <Resumen d={d} irA={setTab} />,
          datos: <MisDatos d={d} accion={accion} />,
          seguridad: <Suspense fallback={<Cargando />}><Seguridad d={d} accion={accion} recargar={recargar} forzar2fa={forzar2fa} /></Suspense>,
          actividad: <Suspense fallback={<Cargando />}><Actividad /></Suspense>,
          avisos: <Suspense fallback={<Cargando />}><MisAvisos /></Suspense>,
        }}
      />
      </div>
    </Pagina>
  );
}
