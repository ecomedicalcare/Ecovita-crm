import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, Route, RouterProvider, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import { AuthProvider, EsperaSesion } from '@/auth/AuthContext';
import { PuertaDelicada } from '@/auth/PuertaDelicada';
import { RequireAuth } from '@/auth/RequireAuth';
import { EsqueletoModulo } from '@/kit/EsqueletoModulo';
import type { FormaEsqueleto } from '@/kit/EsqueletoModulo';
import { FinDeNavegacion, Marco } from '@/marco/Marco';
import { Callado, PantallaCaida } from '@/marco/Fallo';
import { Eco } from '@/marco/eco/Eco';
import { PaginaPendiente } from '@/marco/PaginaPendiente';
import { RedirConversaciones, RedirIndicaciones, RedirMedicoLegales } from '@/marco/Redirecciones';
import { prepintarMarco } from '@/marco/prepintado';
import { adelantarArranque } from '@/marco/arranque';
import { escucharErroresGlobales } from '@/lib/reportarError';
import { MODULOS } from '@/modulos/registro';
import { Avisos, MenuContextual, iniciarTema } from '@/kit';
import './index.css';

/** Pantalla de turnos de la sala: fuera del marco y sin sesión con el enlace (/tv?t=…). */
// Pantallas de acceso secundarias (id-5): se cargan al abrirlas; el login va en la carga inicial.
// Login aparte: el arranque no carga su código (presupuesto de peso, tras pasar al router de datos)
const PaginaLogin = lazy(() => import('@/modulos/login/PaginaLogin').then((m) => ({ default: m.PaginaLogin })));
const PaginaVerificar2fa = lazy(() => import('@/modulos/login/PaginaVerificar2fa').then((m) => ({ default: m.PaginaVerificar2fa })));
const PaginaEmpresa = lazy(() => import('./modulos/login/PaginaEmpresa').then((m) => ({ default: m.PaginaEmpresa })));
const PaginaCambiarContrasena = lazy(() => import('@/modulos/login/PaginaCambiarContrasena').then((m) => ({ default: m.PaginaCambiarContrasena })));
const PaginaRecuperar = lazy(() => import('@/modulos/login/PaginaRecuperar').then((m) => ({ default: m.PaginaRecuperar })));
const PaginaRestablecer = lazy(() => import('@/modulos/login/PaginaRestablecer').then((m) => ({ default: m.PaginaRestablecer })));
const PaginaVerificarCorreo = lazy(() => import('@/modulos/login/PaginaVerificarCorreo').then((m) => ({ default: m.PaginaVerificarCorreo })));
const PaginaTv = lazy(() => import('@/modulos/agenda/tv/PaginaTv'));
/** Panel principal en modo reunión o TV (dash-6): fuera del marco; con ?t= sin sesión mientras el enlace no venza. */
const PaginaPanelTv = lazy(() => import('@/modulos/inicio/tv/PaginaPanelTv'));
/** Validación pública del QR de recetas y órdenes. */
/** Validación pública del QR o código corto de los certificados. */
const PaginaReservar = lazy(() => import('@/modulos/reservar/PaginaReservar'));
const PaginaMiCita = lazy(() => import('@/modulos/reservar/mi-cita/PaginaMiCita'));
const PaginaVolante = lazy(() => import('@/modulos/nomina/volante/PaginaVolante'));
/** La tablet de ponche con el enlace propio de su sede (pon-5): sin sesión y fuera del marco. */
const PaginaTableta = lazy(() => import('@/modulos/ponchar/kiosco/PaginaTableta'));
const PaginaHonorario = lazy(() => import('@/modulos/nomina/honorarios/PaginaHonorario'));
/** Verificación pública del QR del informe médico. */
/** Verificación pública del QR de los documentos médico-legales. */
const PaginaValidarCodigo = lazy(() => import('@/modulos/validar/PaginaValidarCodigo'));
const RedirigirValidar = lazy(() => import('@/modulos/validar/PaginaValidarCodigo').then((m) => ({ default: m.RedirigirValidar })));
const PaginaPortal = lazy(() => import('@/modulos/portal/PaginaPortal'));
const PaginaValidarFactura = lazy(() => import('@/modulos/ventas/validar/PaginaValidarFactura'));
/** Centro legal público (sl-3): sin sesión. */
const PaginaLegal = lazy(() => import('@/modulos/legal/PaginaLegal'));
/** Carnet para imprimir (con su QR): se descarga al abrirlo, no en la carga inicial (plan de rendimiento, fase 1). */
const PaginaCarnet = lazy(() => import('@/modulos/pacientes/carnet/PaginaCarnet').then((m) => ({ default: m.PaginaCarnet })));
const PaginaPos = lazy(() => import('@/modulos/pos/offline/EntradaPos')); // pos-3: con sesión o, sin internet, con PIN
// Forma del esqueleto de cada pantalla (mov-8, T3): se baja aparte apenas arranca, para no pesar en la carga inicial; hasta
// que llega, el esqueleto usa la forma por defecto del kit
let formas: Record<string, FormaEsqueleto> = {};
void import('@/modulos/esqueletos').then((m) => { formas = m.ESQUELETOS; }).catch(() => undefined);
const EsqueletoRuta = ({ ruta }: { ruta: string }) => <EsqueletoModulo {...formas[ruta]} />;

iniciarTema(); // igual que theme-toggle.js del CRM, antes de pintar
// Tras publicar una versión nueva, una pestaña abierta pide piezas que ya no existen («Failed to fetch dynamically
// imported module»): se recarga una vez para traer la versión nueva (no en bucle: una vez cada 30 s como máximo).
window.addEventListener('vite:preloadError', (ev) => {
  if (!navigator.onLine) return; // sin red no es una versión nueva: recargar perdería lo que se está haciendo (POS sin conexión)
  try { const t = Number(sessionStorage.getItem('ecoRecargaVersion') ?? 0); if (Date.now() - t < 30_000) return; sessionStorage.setItem('ecoRecargaVersion', String(Date.now())); } catch { /* sin almacenamiento */ }
  ev.preventDefault(); window.location.reload();
});
escucharErroresGlobales(); // auditoría de carga #5: errores fuera de React a la API
prepintarMarco(); // preferencias de «Personalizar», corriente de fondo y menú sin animación al cargar
adelantarArranque(); // la pantalla abierta y sus datos, en paralelo con la sesión (plan de rendimiento, fase 1)

// Router de datos (Carlos, 11-dic-2026): permite useBlocker, el aviso de cambios sin guardar al navegar dentro del CRM
const router = createBrowserRouter(
  createRoutesFromElements(
    // Ruta sin camino que envuelve todo: si algo falla fuera de una pantalla (p. ej. no baja un archivo tras un
    // despliegue), se ve un aviso en español con «Recargar» y no la página de error de React Router (SKE-001)
    <Route errorElement={<PantallaCaida />}>
    <Route path="/login" element={<Suspense fallback={null}><PaginaLogin /></Suspense>} />
    <Route path="/tv" element={<Suspense fallback={null}><PaginaTv /></Suspense>} />
    <Route path="/panel-tv" element={<Suspense fallback={null}><PaginaPanelTv /></Suspense>} />
    <Route path="/tableta-ponche" element={<Suspense fallback={null}><PaginaTableta /></Suspense>} />
    <Route path="/pos" element={<><Suspense fallback={null}><PaginaPos /></Suspense><Callado nombre="eco"><Eco soloPantalla /></Callado></>} />
    {/* qr-1: una sola validación /validar/:codigo; las direcciones viejas (QR ya impresos) llevan a la nueva */}
    {(['indicacion', 'certificado', 'evaluacion', 'pacs', 'reporte-salud', 'medico-legal', 'nota'] as const).map((t) =>
      <Route key={t} path={`/validar/${t}`} element={<Suspense fallback={null}><RedirigirValidar tipo={t} /></Suspense>} />)}
    <Route path="/validar/:codigo" element={<Suspense fallback={null}><PaginaValidarCodigo /></Suspense>} />
    <Route path="/validar/factura" element={<Suspense fallback={null}><PaginaValidarFactura /></Suspense>} />
    {/* qr-2b: portal del paciente desde el QR del ticket de acceso (/portal/V-…#k=CLAVE) o a mano (/portal) */}
    <Route path="/portal" element={<Suspense fallback={null}><PaginaPortal /></Suspense>} />
    <Route path="/portal/:numero" element={<Suspense fallback={null}><PaginaPortal /></Suspense>} />
    <Route path="/reservar" element={<Suspense fallback={null}><PaginaReservar /></Suspense>} />
    <Route path="/mi-cita" element={<Suspense fallback={null}><PaginaMiCita /></Suspense>} />
    <Route path="/volante" element={<Suspense fallback={null}><PaginaVolante /></Suspense>} />
    <Route path="/honorario" element={<Suspense fallback={null}><PaginaHonorario /></Suspense>} />
    <Route path="/privacidad" element={<Suspense fallback={null}><PaginaLegal /></Suspense>} />
    <Route path="/legal" element={<Suspense fallback={null}><PaginaLegal /></Suspense>} />
    <Route path="/verificar-2fa" element={<Suspense fallback={null}><PaginaVerificar2fa /></Suspense>} />
    <Route path="/recuperar-contrasena" element={<Suspense fallback={null}><PaginaRecuperar /></Suspense>} />
    <Route path="/restablecer-contrasena" element={<Suspense fallback={null}><PaginaRestablecer /></Suspense>} />
    <Route path="/verificar-correo" element={<Suspense fallback={null}><PaginaVerificarCorreo /></Suspense>} />
    <Route element={<RequireAuth />}>
      <Route path="/cambiar-contrasena" element={<Suspense fallback={null}><PaginaCambiarContrasena /></Suspense>} />
      <Route path="/empresa" element={<Suspense fallback={null}><PaginaEmpresa /></Suspense>} />
      {/* Documentos para imprimir: fuera del marco del CRM */}
      <Route element={<RequireAuth permiso="puede_ver_pacientes" />}>
        <Route path="/pacientes/carnet" element={<Suspense fallback={null}><PaginaCarnet /></Suspense>} />
      </Route>
      <Route element={<Marco />}>
        {/* Rutas generadas desde src/modulos/registro.ts, cada una con su permiso */}
        {MODULOS.map(({ ruta, permiso, soloSuperadmin, Pagina }) => (
          <Route key={ruta} element={<RequireAuth permiso={permiso} soloSuperadmin={soloSuperadmin} />}>
            <Route
              path={ruta}
              element={
                <PuertaDelicada>
                  <Suspense fallback={<EsqueletoRuta ruta={ruta} />}>
                    <Pagina />
                    <FinDeNavegacion />
                  </Suspense>
                </PuertaDelicada>
              }
            />
          </Route>
        ))}
        {/* Rutas viejas del menú → las nuevas de Documentos médicos */}
        <Route path="/indicaciones" element={<RedirIndicaciones />} />
        <Route path="/conversaciones" element={<RedirConversaciones />} />
        <Route path="/documentos_legales" element={<RedirMedicoLegales />} />
        <Route path="/documentos-legales" element={<RedirMedicoLegales />} />
        {/* S8 (RES-017): /finanzas no es un módulo; lleva a Reportes › Finanzas en vez de caer en el Inicio sin avisar */}
        <Route path="/finanzas" element={<Navigate to="/reportes?tab=finanzas" replace />} />
        {/* doc-2b: las plantillas de certificados y médico-legales viven en Plantillas */}
        <Route path="/certificados/plantillas" element={<Navigate to="/plantillas?pestana=certificados" replace />} />
        <Route path="/medico-legales/plantillas" element={<Navigate to="/plantillas?pestana=legales" replace />} />
        {/* Módulos del menú que aún no se migraron: aviso con el enlace al CRM actual */}
        <Route path="*" element={<><PaginaPendiente /><FinDeNavegacion /></>} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
    </Route>,
  ),
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <EsperaSesion>
      <RouterProvider router={router} />
      </EsperaSesion>
      <Avisos />
      <MenuContextual />
    </AuthProvider>
  </StrictMode>,
);
