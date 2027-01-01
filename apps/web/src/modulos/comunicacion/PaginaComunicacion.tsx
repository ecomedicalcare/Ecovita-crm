import { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { esSuperAdmin } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { CabeceraPagina, Cargando, Pagina, PestanasGoo, confirmar } from '@/kit';
import { cn } from '@/lib/utils';
import { Conversaciones } from '../conversaciones/Conversaciones';

// Recepción solo abre la bandeja: lo del superadministrador baja al abrir su pestaña
const Recepcionista = lazy(() => import('../configuracion/eco/Recepcionista').then((m) => ({ default: m.Recepcionista })));
const Canales = lazy(() => import('./Canales').then((m) => ({ default: m.Canales })));

const SECCIONES = [
  { valor: 'conversaciones', etiqueta: 'Conversaciones', corta: 'Mensajes', icono: 'messages-square', sub: 'Lo que escriben tus pacientes y lo que contesta la recepcionista.' },
  { valor: 'recepcionista', etiqueta: 'Recepcionista', corta: 'Recepción', icono: 'headset', sub: 'Enciéndela, pruébala y enséñale lo que no supo contestar.' },
  { valor: 'canales', etiqueta: 'Canales', icono: 'plug', sub: 'Conecta tus cuentas y decide cómo trabaja la bandeja.' },
];

/**
 * Comunicación (ronda 2, Carlos 1-ene-2027: «un solo módulo»): la bandeja, la recepcionista y los canales bajo un solo menú. La
 * sección va en `?s=`; los permisos no cambian: la bandeja pide «Atender conversaciones» y las otras dos son del superadministrador
 * (la API lo exige en cada ruta). Quien solo tiene la bandeja no ve pestañas.
 */
export function PaginaComunicacion() {
  const { usuario } = useAuth(), [sp, setSp] = useSearchParams();
  const todas = esSuperAdmin(usuario?.rol), s = (todas && SECCIONES.find((x) => x.valor === sp.get('s'))) || SECCIONES[0]!;
  // En el celular, con una conversación abierta se ve solo ella
  const leyendo = s.valor === 'conversaciones' && !!Number(sp.get('ver')) && 'max-lg:hidden!';
  // Una cita a medio llenar o unos ajustes sin guardar se perderían al cambiar de sección
  const cambiar = async (v: string) => {
    if (document.querySelector('[data-cfg-sucio]') && !(await confirmar({ title: 'Tienes cambios sin guardar', html: 'Si cambias de pestaña, los cambios se pierden.', confirmButtonText: 'Salir sin guardar' })).isConfirmed) return;
    setSp(v === 'conversaciones' ? {} : { s: v });
  };
  return (
    <Pagina>
      <CabeceraPagina icono="messages-square" titulo="Comunicación" clase={cn(leyendo)} sub={s.sub} />
      {todas && <PestanasGoo etiqueta="Secciones de Comunicación" controla="comunicacion-seccion" className={cn(leyendo)} activa={s.valor} pestanas={SECCIONES} onCambiar={(v) => void cambiar(v)} />}
      <div id="comunicacion-seccion" className="flex min-w-0 flex-col gap-6">
        {s.valor === 'conversaciones' ? <Conversaciones /> : <Suspense fallback={<Cargando />}>{s.valor === 'canales' ? <Canales /> : <Recepcionista />}</Suspense>}
      </div>
    </Pagina>
  );
}
