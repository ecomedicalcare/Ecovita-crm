import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { tienePermiso, type EmpleadoNomFila, type FiltrosEmpleadosNom } from '@ecovita/shared';
import { Apilado, Boton, CabeceraPagina, FranjaResumen, Pagina, PestanasGoo, Vacio, useYaAbierto, Reintentar } from '@/kit';
import { EsqueletoModulo } from '@/kit/EsqueletoModulo';
import { useAuth } from '@/auth/AuthContext';
import { guardarVista, useConsulta, useVista } from '@/lib/consulta';
import { CLAVE_RESUMEN, CLAVE_RESUMEN_NOV, resumen, resumenNovedades } from './api';
import { Empleados } from './Empleados';
import type { SalidaDe } from './ModalSalida';
import { AvisoCategoria, Pulso, cifrasNomina, cifrasNovedades } from './Pulso';
import { cifrasHonorarios } from './honorarios/cifras';
import { CLAVE_HONORARIOS, honorarios } from './honorarios/api';

// Cada pestaña baja aparte, cuando se abre (M4): la página entra con Empleados y lo demás no pesa en la primera visita
const Novedades = lazy(() => import('./novedades/Novedades').then((m) => ({ default: m.Novedades })));
const Prestamos = lazy(() => import('./prestamos/Prestamos').then((m) => ({ default: m.Prestamos })));
const Quincenas = lazy(() => import('./quincenas/Quincenas').then((m) => ({ default: m.Quincenas })));
const Declaraciones = lazy(() => import('./declaraciones/Declaraciones').then((m) => ({ default: m.Declaraciones })));
const Ausencias = lazy(() => import('./ausencias/Ausencias').then((m) => ({ default: m.Ausencias })));
const ReportesNomina = lazy(() => import('./reportes/ReportesNomina').then((m) => ({ default: m.ReportesNomina })));
const Ponche = lazy(() => import('./ponche/Ponche').then((m) => ({ default: m.Ponche })));
const ReportesHonorarios = lazy(() => import('./honorarios/ReportesHonorarios').then((m) => ({ default: m.ReportesHonorarios })));
const ModalFicha = lazy(() => import('./ficha/ModalFicha').then((m) => ({ default: m.ModalFicha })));
const ModalBaja = lazy(() => import('./ModalBaja').then((m) => ({ default: m.ModalBaja })));
const ModalSalida = lazy(() => import('./ModalSalida').then((m) => ({ default: m.ModalSalida })));
const ModalImportar = lazy(() => import('./ModalImportar').then((m) => ({ default: m.ModalImportar })));
const Honorarios = lazy(() => import('./honorarios/Honorarios').then((m) => ({ default: m.Honorarios })));

/**
 * /nomina (nom-1): plantilla de página (plan-nomina §0.4): título → tarjetas de cifra → pestañas con «Resumen» → filtros →
 * contenido. Pestañas: Empleados (lista y ficha), Quincenas (cálculo, nom-3), Declaraciones (TSS, IR-3, IR-13, DGT-3 y DGT-4, nom-7d), Novedades y Préstamos (nom-2), Ausencias (vacaciones, licencias y permisos, nom-8v). cfg-nom (Carlos 16-dic-2026): Estructura y
 * Parámetros pasaron a Configuraciones › Nómina y personal (botón «Configurar»). En Novedades y Préstamos las
 * cifras de arriba son las suyas. Ponche (pon-1): horarios, sedes y reglas; las marcas llegan en pon-2. Honorarios (hon-1):
 * acuerdos por médico, solo con puede_ver_honorarios.
 */
type Pestana = 'empleados' | 'quincenas' | 'declaraciones' | 'novedades' | 'ausencias' | 'prestamos' | 'reportes' | 'ponche' | 'honorarios';
const INICIAL: FiltrosEmpleadosNom & { pestana: Pestana } = { pestana: 'empleados', q: '', estado: 'activo', tipo: '', dep: '', p: 1 };
const PESTANAS: { valor: Pestana; etiqueta: string; corta?: string; icono: string }[] = [
  { valor: 'empleados', etiqueta: 'Empleados', icono: 'users-round' }, { valor: 'quincenas', etiqueta: 'Quincenas', icono: 'calculator' },
  { valor: 'declaraciones', etiqueta: 'Declaraciones', corta: 'Fiscal', icono: 'landmark' },
  { valor: 'novedades', etiqueta: 'Novedades', icono: 'clipboard-list' }, { valor: 'ausencias', etiqueta: 'Ausencias', icono: 'plane' },
  { valor: 'prestamos', etiqueta: 'Préstamos', icono: 'hand-coins' }, { valor: 'ponche', etiqueta: 'Ponche', icono: 'clock' }, { valor: 'honorarios', etiqueta: 'Honorarios', icono: 'stethoscope' },
  { valor: 'reportes', etiqueta: 'Reportes', icono: 'chart-column' },
];

/** cfg-nom: pestaña vieja → sección de Configuraciones › Nómina y personal. */
const CFG_VIEJA: Record<string, string> = { parametros: 'ley', estructura: 'estructura' };

export function PaginaNomina() {
  const { usuario } = useAuth();
  const perm = (x: Parameters<typeof tienePermiso>[2]) => tienePermiso(usuario?.permisos ?? [], usuario?.rol, x);
  const editar = perm('puede_calcular_nomina');
  const permisos = { editar, aprobar: perm('puede_aprobar_nomina'), pagar: perm('puede_pagar_nomina') };
  const [f, setF] = useVista('nomina', INICIAL);
  // pon-4b: la campana abre Nómina › Ponche con «?pestana=ponche». BTN-006: la pestaña queda en la dirección, así que al
  // recargar se vuelve a la misma. `ultimo` distingue un cambio de la dirección (se adopta) de un cambio de pestaña (se escribe).
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const ultimo = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const p = sp.get('pestana');
    // cfg-nom (C3): los enlaces viejos a Parámetros o Estructura llevan a su sección de Configuraciones
    if (p && CFG_VIEJA[p]) { nav(`/configuracion/nomina?s=${CFG_VIEJA[p]}`, { replace: true }); return; }
    if (!PESTANAS.some((x) => x.valor === f.pestana)) { setF((a) => ({ ...a, pestana: 'empleados' })); return; }
    if (p !== ultimo.current && p && PESTANAS.some((x) => x.valor === p)) {
      ultimo.current = p;
      if (p !== f.pestana) setF((a) => ({ ...a, pestana: p as Pestana }));
      return;
    }
    const quiere = f.pestana === 'empleados' ? null : f.pestana;
    ultimo.current = quiere;
    if (p === quiere) return;
    const n = new URLSearchParams(sp);
    if (quiere) n.set('pestana', quiere); else n.delete('pestana');
    setSp(n, { replace: true });
  }, [f.pestana, sp, setSp, setF, nav]);
  const poner = useCallback((x: Partial<FiltrosEmpleadosNom>) => setF((a) => ({ ...a, p: 1, pestana: 'empleados', ...x })), [setF]);
  const { datos: r, error, recargar } = useConsulta(CLAVE_RESUMEN, resumen);
  const { datos: rn } = useConsulta(CLAVE_RESUMEN_NOV, resumenNovedades);
  // hon-1 (H11): Honorarios solo para quien ve honorarios; sus cifras no las ve quien solo ve Nómina
  const verHon = perm('puede_ver_honorarios');
  const { datos: hon } = useConsulta(CLAVE_HONORARIOS, honorarios, { activa: verHon && f.pestana === 'honorarios' });
  const pestanas = verHon ? PESTANAS : PESTANAS.filter((p) => p.valor !== 'honorarios');
  const [ficha, setFicha] = useState<number | null>(null);
  const [baja, setBaja] = useState<EmpleadoNomFila | null>(null);
  const [importar, setImportar] = useState(false);
  const [salida, setSalida] = useState<SalidaDe | null>(null);
  const yaFicha = useYaAbierto(ficha !== null), yaBaja = useYaAbierto(!!baja), yaSalida = useYaAbierto(!!salida), yaImportar = useYaAbierto(importar);
  // nom-8 (D1): a quien no es de honorarios se le registra la salida con su liquidación; ModalBaja queda para honorarios.
  const darBaja = (e: EmpleadoNomFila) => (e.tipo === 'honorarios' ? setBaja(e) : setSalida({ empleado: e.id, nombre: e.nombre }));
  const verLiquidacion = (id: number) => { setSalida(null); guardarVista('nomina-quincenas', { abierta: id }); setF((a) => ({ ...a, pestana: 'quincenas' })); };
  if (!r && !error) return <EsqueletoModulo cifras={3} pestanas />;
  const ir = (pestana: Pestana) => setF((a) => ({ ...a, pestana }));
  const nom2 = f.pestana === 'novedades' || f.pestana === 'prestamos';
  return (
    <Pagina>
      <CabeceraPagina icono="banknote" titulo="Nómina" sub="Quién trabaja en el centro, en qué puesto y con qué salario, y las reglas de ley con que se calcula su pago."
        acciones={<Boton variante="ghost" icono="settings" onClick={() => nav('/configuracion/nomina')}>Configurar</Boton>} />
      <FranjaResumen tarjetas titulo="Resumen de la nómina" cifras={f.pestana === 'honorarios' && verHon ? cifrasHonorarios(hon) : nom2 ? cifrasNovedades(rn, ir) : cifrasNomina(r, poner)}
        pestanas={<PestanasGoo etiqueta="Secciones de Nómina" activa={f.pestana} onCambiar={(v) => setF((a) => ({ ...a, pestana: v as Pestana }))}
          pestanas={pestanas.map((p) => ({ ...p, contador: p.valor === 'empleados' ? r?.activos : p.valor === 'novedades' ? rn?.por_aprobar || undefined : undefined }))} />}>
        <Pulso r={r} filtrar={poner} />
      </FranjaResumen>
      {f.pestana === 'empleados' && <AvisoCategoria r={r} irParametros={() => nav('/configuracion/nomina?s=ley')} />}
      {error && !r && <Vacio error icono="wifi-off" titulo="No se pudo cargar la nómina" detalle={String(error)} extra={<Reintentar fn={recargar} />} />}
      {f.pestana === 'empleados' && <Empleados f={f} poner={poner} editar={editar} detalle={editar || permisos.aprobar} abrir={setFicha} nuevo={() => setFicha(0)} importar={() => setImportar(true)} darBaja={darBaja} />}
      <Suspense fallback={<div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>}>
      {f.pestana === 'quincenas' && <Quincenas editar={editar} aprobar={permisos.aprobar} />}
      {f.pestana === 'declaraciones' && <Declaraciones />}
      {f.pestana === 'novedades' && <Novedades editar={editar} aprobar={permisos.aprobar} />}
      {f.pestana === 'ausencias' && <Ausencias editar={editar} aprobar={permisos.aprobar} />}
      {f.pestana === 'prestamos' && <Prestamos permisos={permisos} />}
      {f.pestana === 'ponche' && <Ponche />}
      {f.pestana === 'honorarios' && verHon && <Honorarios />}
      {f.pestana === 'reportes' && <Apilado><ReportesNomina detalle={editar || permisos.aprobar} abrirFicha={setFicha} />
        {verHon && <ReportesHonorarios />}</Apilado>}
      </Suspense>
      <Suspense fallback={null}>
        {yaFicha && <ModalFicha id={ficha} editar={editar} detalle={editar || permisos.aprobar} onCerrar={() => setFicha(null)} />}
        {yaBaja && <ModalBaja e={baja} onCerrar={() => setBaja(null)} />}
        {yaSalida && <ModalSalida de={salida} onCerrar={() => setSalida(null)} onListo={verLiquidacion} />}
        {editar && yaImportar && <ModalImportar abierto={importar} onCerrar={() => setImportar(false)} />}
      </Suspense>
    </Pagina>
  );
}
