import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { tienePermiso, type EmpleadoNomFila, type FiltrosEmpleadosNom } from '@ecovita/shared';
import { Boton, FranjaResumen, Icono, PestanasGoo, Vacio } from '@/kit';
import { EsqueletoModulo } from '@/kit/EsqueletoModulo';
import { useAuth } from '@/auth/AuthContext';
import { guardarVista, useConsulta, useVista } from '@/lib/consulta';
import { CLAVE_RESUMEN, CLAVE_RESUMEN_NOV, resumen, resumenNovedades } from './api';
import { Empleados } from './Empleados';
import { ModalBaja } from './ModalBaja';
import { ModalImportar } from './ModalImportar';
import { ModalSalida, type SalidaDe } from './ModalSalida';
import { Pulso, cifrasNomina, cifrasNovedades } from './Pulso';
import { ModalFicha } from './ficha/ModalFicha';
import { Novedades } from './novedades/Novedades';
import { Prestamos } from './prestamos/Prestamos';
import { Quincenas } from './quincenas/Quincenas';
import { Declaraciones } from './declaraciones/Declaraciones';
import { Ausencias } from './ausencias/Ausencias';
import { ReportesNomina } from './reportes/ReportesNomina';
import { Ponche } from './ponche/Ponche';
import { Honorarios, cifrasHonorarios } from './honorarios/Honorarios';
import { ReportesHonorarios } from './honorarios/ReportesHonorarios';
import { CLAVE_HONORARIOS, honorarios } from './honorarios/api';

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
  const { datos: r, error } = useConsulta(CLAVE_RESUMEN, resumen);
  const { datos: rn } = useConsulta(CLAVE_RESUMEN_NOV, resumenNovedades);
  // hon-1 (H11): Honorarios solo para quien ve honorarios; sus cifras no las ve quien solo ve Nómina
  const verHon = perm('puede_ver_honorarios');
  const { datos: hon } = useConsulta(CLAVE_HONORARIOS, honorarios, { activa: verHon && f.pestana === 'honorarios' });
  const pestanas = verHon ? PESTANAS : PESTANAS.filter((p) => p.valor !== 'honorarios');
  const [ficha, setFicha] = useState<number | null>(null);
  const [baja, setBaja] = useState<EmpleadoNomFila | null>(null);
  const [importar, setImportar] = useState(false);
  const [salida, setSalida] = useState<SalidaDe | null>(null);
  // nom-8 (D1): a quien no es de honorarios se le registra la salida con su liquidación; ModalBaja queda para honorarios.
  const darBaja = (e: EmpleadoNomFila) => (e.tipo === 'honorarios' ? setBaja(e) : setSalida({ empleado: e.id, nombre: e.nombre }));
  const verLiquidacion = (id: number) => { setSalida(null); guardarVista('nomina-quincenas', { abierta: id }); setF((a) => ({ ...a, pestana: 'quincenas' })); };
  if (!r && !error) return <EsqueletoModulo cifras={4} pestanas />;
  const ir = (pestana: Pestana) => setF((a) => ({ ...a, pestana }));
  const nom2 = f.pestana === 'novedades' || f.pestana === 'prestamos';
  return (
    <div className="ck-page ck-apilado">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="banknote" /></span> Nómina</h1>
          <p className="ck-sub">Quién trabaja en el centro, en qué puesto y con qué salario, y las reglas de ley con que se calcula su pago.</p>
        </div>
        <Boton className="self-start" variante="ghost" icono="settings" onClick={() => nav('/configuracion/nomina')}>Configurar</Boton>
      </header>
      <FranjaResumen tarjetas titulo="Resumen de la nómina" cifras={f.pestana === 'honorarios' && verHon ? cifrasHonorarios(hon) : nom2 ? cifrasNovedades(rn, ir) : cifrasNomina(r, poner, () => nav('/configuracion/nomina?s=ley'))}
        pestanas={<PestanasGoo etiqueta="Secciones de Nómina" activa={f.pestana} onCambiar={(v) => setF((a) => ({ ...a, pestana: v as Pestana }))}
          pestanas={pestanas.map((p) => ({ ...p, contador: p.valor === 'empleados' ? r?.activos : p.valor === 'novedades' ? rn?.por_aprobar || undefined : undefined }))} />}>
        <Pulso r={r} filtrar={poner} />
      </FranjaResumen>
      {error && !r && <Vacio error icono="wifi-off" titulo="No se pudo cargar la nómina" detalle={String(error)} />}
      {f.pestana === 'empleados' && <Empleados f={f} poner={poner} editar={editar} detalle={editar || permisos.aprobar} abrir={setFicha} nuevo={() => setFicha(0)} importar={() => setImportar(true)} darBaja={darBaja} />}
      {f.pestana === 'quincenas' && <Quincenas editar={editar} aprobar={permisos.aprobar} />}
      {f.pestana === 'declaraciones' && <Declaraciones />}
      {f.pestana === 'novedades' && <Novedades editar={editar} aprobar={permisos.aprobar} />}
      {f.pestana === 'ausencias' && <Ausencias editar={editar} aprobar={permisos.aprobar} />}
      {f.pestana === 'prestamos' && <Prestamos permisos={permisos} />}
      {f.pestana === 'ponche' && <Ponche />}
      {f.pestana === 'honorarios' && verHon && <Honorarios />}
      {f.pestana === 'reportes' && <div className="ck-apilado"><ReportesNomina detalle={editar || permisos.aprobar} abrirFicha={setFicha} />
        {verHon && <ReportesHonorarios />}</div>}
      <ModalFicha id={ficha} editar={editar} detalle={editar || permisos.aprobar} onCerrar={() => setFicha(null)} />
      <ModalBaja e={baja} onCerrar={() => setBaja(null)} />
      <ModalSalida de={salida} onCerrar={() => setSalida(null)} onListo={verLiquidacion} />
      {editar && <ModalImportar abierto={importar} onCerrar={() => setImportar(false)} />}
    </div>
  );
}
