import { useCallback, useState } from 'react';
import { tienePermiso, type EmpleadoNomFila, type FiltrosEmpleadosNom } from '@ecovita/shared';
import { FranjaResumen, Icono, PestanasGoo, Vacio } from '@/kit';
import { EsqueletoModulo } from '@/kit/EsqueletoModulo';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta, useVista } from '@/lib/consulta';
import { CLAVE_PARAMETROS, CLAVE_RESUMEN, parametros, resumen } from './api';
import { Categoria } from './Categoria';
import { Empleados } from './Empleados';
import { Estructura } from './Estructura';
import { ModalBaja } from './ModalBaja';
import { ModalImportar } from './ModalImportar';
import { Parametros } from './Parametros';
import { Pulso, cifrasNomina } from './Pulso';
import { ModalFicha } from './ficha/ModalFicha';

/**
 * /nomina (nom-1): plantilla de página (plan-nomina §0.4): título → tarjetas de cifra → pestañas con «Resumen» → filtros →
 * contenido. Pestañas: Empleados (lista y ficha), Estructura (departamentos, cargos con escala y centros de costo) y
 * Parámetros (las reglas de ley y el tamaño de la empresa). Nóminas, honorarios y ponche llegan en las fases siguientes.
 */
type Pestana = 'empleados' | 'estructura' | 'parametros';
const INICIAL: FiltrosEmpleadosNom & { pestana: Pestana } = { pestana: 'empleados', q: '', estado: 'activo', tipo: '', dep: '', p: 1 };
const PESTANAS: { valor: Pestana; etiqueta: string; icono: string }[] = [
  { valor: 'empleados', etiqueta: 'Empleados', icono: 'users-round' }, { valor: 'estructura', etiqueta: 'Estructura', icono: 'folder-tree' },
  { valor: 'parametros', etiqueta: 'Parámetros', icono: 'scale' },
];

export function PaginaNomina() {
  const { usuario } = useAuth();
  const editar = tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_calcular_nomina');
  const [f, setF] = useVista('nomina', INICIAL);
  const poner = useCallback((x: Partial<FiltrosEmpleadosNom>) => setF((a) => ({ ...a, p: 1, pestana: 'empleados', ...x })), [setF]);
  const { datos: r, error } = useConsulta(CLAVE_RESUMEN, resumen);
  const { datos: par, error: errPar } = useConsulta(CLAVE_PARAMETROS, parametros);
  const [ficha, setFicha] = useState<number | null>(null);
  const [baja, setBaja] = useState<EmpleadoNomFila | null>(null);
  const [importar, setImportar] = useState(false);
  if (!r && !error) return <EsqueletoModulo cifras={4} pestanas />;
  const irParametros = () => setF((a) => ({ ...a, pestana: 'parametros' }));
  return (
    <div className="ck-page ck-apilado">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="banknote" /></span> Nómina</h1>
          <p className="ck-sub">Quién trabaja en el centro, en qué puesto y con qué salario, y las reglas de ley con que se calcula su pago.</p>
        </div>
      </header>
      <FranjaResumen tarjetas titulo="Resumen de la nómina" cifras={cifrasNomina(r, poner, irParametros)}
        pestanas={<PestanasGoo etiqueta="Secciones de Nómina" activa={f.pestana} onCambiar={(v) => setF((a) => ({ ...a, pestana: v as Pestana }))}
          pestanas={PESTANAS.map((p) => ({ ...p, contador: p.valor === 'empleados' ? r?.activos : undefined,
            aviso: p.valor === 'parametros' && r?.categoria.cambia ? 'warn' as const : undefined }))} />}>
        <Pulso r={r} filtrar={poner} />
      </FranjaResumen>
      {error && !r && <Vacio error icono="wifi-off" titulo="No se pudo cargar la nómina" detalle={String(error)} />}
      {f.pestana === 'empleados' && <Empleados f={f} poner={poner} editar={editar} abrir={setFicha} nuevo={() => setFicha(0)} importar={() => setImportar(true)} darBaja={setBaja} />}
      {f.pestana === 'estructura' && <Estructura editar={editar} />}
      {f.pestana === 'parametros' && (par ? <Parametros d={par} categoria={<Categoria c={r?.categoria} />} />
        : errPar ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar los parámetros" detalle={String(errPar)} />
        : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>)}
      <ModalFicha id={ficha} editar={editar} onCerrar={() => setFicha(null)} />
      <ModalBaja e={baja} onCerrar={() => setBaja(null)} />
      {editar && <ModalImportar abierto={importar} onCerrar={() => setImportar(false)} />}
    </div>
  );
}
