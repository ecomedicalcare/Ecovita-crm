import { useMemo } from 'react';
import { FORMAS_PAGO, TIPOS_EMPLEADO, fueraDeEscala, type EmpleadoEntrada, type FichaEmpleado } from '@ecovita/shared';
import { Campo, CampoArea, CampoControl, Icono, money, Seleccion, type useErrores } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_ENLACES, CLAVE_ESTRUCTURA, enlaces, estructura } from '../api';
import { CAMPOS, TITULO } from '../clases';

/**
 * Bloques de los datos del empleado (nom-1; M3 los separa para el asistente de «Nuevo empleado»). Cada campo muestra su
 * error debajo con la regla de `empleadoSchema` (shared, la misma de la API). Los datos de contacto llevan
 * `autoComplete="off"`: son de otra persona y el navegador no debe rellenarlos con los de quien escribe (FRM-011).
 */
export interface PropsSeccion {
  f: EmpleadoEntrada;
  pon: (x: Partial<EmpleadoEntrada>) => void;
  e: ReturnType<typeof useErrores<unknown>>;
  ficha: FichaEmpleado | null;
}

/** Claves de cada paso del asistente (las mismas del esquema). */
export const CLAVES_PERSONA = ['nombres', 'apellidos', 'documento', 'codigo', 'sexo', 'nacimiento', 'telefono', 'correo', 'direccion', 'nss',
  'emergencia_nombre', 'emergencia_telefono', 'emergencia_parentesco'] as const;
export const CLAVES_PUESTO = ['tipo', 'ingreso', 'departamento_id', 'cargo_id', 'nivel_id', 'centro_costo_id', 'salario', 'socio', 'usuario_id', 'medico_id',
  'forma_pago', 'banco', 'tipo_cuenta', 'cuenta', 'notas'] as const;

type Sel = 'departamento_id' | 'cargo_id' | 'nivel_id' | 'centro_costo_id' | 'usuario_id' | 'medico_id';
const num = (v: string) => (v ? Number(v) : null);

function useCampos({ f, pon }: PropsSeccion) {
  const txt = (k: keyof EmpleadoEntrada, max = 120, tipo = 'text', privado = false) => (
    <Campo type={tipo} maxLength={max} value={String(f[k] ?? '')} autoComplete={privado ? 'off' : undefined}
      onChange={(x) => pon({ [k]: x.target.value } as Partial<EmpleadoEntrada>)} />);
  const sel = (k: Sel, ops: { id: number; nombre: string }[], vacio: string, extra?: Partial<EmpleadoEntrada>) => (
    <Seleccion valor={String(f[k] ?? '')} onCambiar={(v) => pon({ [k]: num(v), ...extra })}
      opciones={[{ valor: '', etiqueta: vacio }, ...ops.map((o) => ({ valor: String(o.id), etiqueta: o.nombre }))]} />);
  return { txt, sel };
}

export function SecPersona(p: PropsSeccion) {
  const { f, pon, e } = p, { txt } = useCampos(p);
  return (<>
    <h3 className={TITULO}><Icono n="user-round" /> Persona</h3>
    <div className={CAMPOS}>
      <CampoControl etiqueta="Nombres *" {...e.para('nombres')}>{txt('nombres')}</CampoControl>
      <CampoControl etiqueta="Apellidos *" {...e.para('apellidos')}>{txt('apellidos')}</CampoControl>
      <CampoControl etiqueta="Cédula o pasaporte *" ayuda="La cédula se revisa con su dígito verificador." {...e.para('documento')}>{txt('documento', 30, 'text', true)}</CampoControl>
      <CampoControl etiqueta="Código" ayuda="Vacío: se asigna solo." {...e.para('codigo')}>{txt('codigo', 20)}</CampoControl>
      <CampoControl etiqueta="Sexo" {...e.para('sexo')}><Seleccion valor={String(f.sexo ?? '')} onCambiar={(v) => pon({ sexo: (v || null) as EmpleadoEntrada['sexo'] })}
        opciones={[{ valor: '', etiqueta: 'Sin indicar' }, { valor: 'F', etiqueta: 'Femenino' }, { valor: 'M', etiqueta: 'Masculino' }]} /></CampoControl>
      <CampoControl etiqueta="Fecha de nacimiento" {...e.para('nacimiento')}>{txt('nacimiento', 10, 'date')}</CampoControl>
      <CampoControl etiqueta="Teléfono" {...e.para('telefono')}>{txt('telefono', 40, 'tel', true)}</CampoControl>
      <CampoControl etiqueta="Correo" {...e.para('correo')}>{txt('correo', 200, 'email', true)}</CampoControl>
      <CampoControl etiqueta="Dirección" ancho {...e.para('direccion')}>{txt('direccion', 300, 'text', true)}</CampoControl>
      <CampoControl etiqueta="NSS (seguridad social)" {...e.para('nss')}>{txt('nss', 30, 'text', true)}</CampoControl>
    </div>
  </>);
}

export function SecEmergencia(p: PropsSeccion) {
  const { e } = p, { txt } = useCampos(p);
  return (<>
    <h3 className={TITULO}><Icono n="phone" /> Contacto de emergencia</h3>
    <div className={CAMPOS}>
      <CampoControl etiqueta="Nombre" {...e.para('emergencia_nombre')}>{txt('emergencia_nombre', 120, 'text', true)}</CampoControl>
      <CampoControl etiqueta="Teléfono" {...e.para('emergencia_telefono')}>{txt('emergencia_telefono', 40, 'tel', true)}</CampoControl>
      <CampoControl etiqueta="Parentesco" {...e.para('emergencia_parentesco')}>{txt('emergencia_parentesco', 40)}</CampoControl>
    </div>
  </>);
}

export function SecPuesto(p: PropsSeccion) {
  const { f, pon, e, ficha } = p, { txt, sel } = useCampos(p);
  const { datos: est } = useConsulta(CLAVE_ESTRUCTURA, estructura);
  const cargo = est?.cargos.find((c) => c.id === f.cargo_id);
  const nivel = cargo?.niveles.find((n) => n.id === f.nivel_id) ?? null;
  const fuera = f.salario !== undefined && !ficha ? fueraDeEscala(f.salario, nivel) : null;
  return (<>
    <h3 className={TITULO}><Icono n="briefcase" /> Puesto</h3>
    <div className={CAMPOS}>
      <CampoControl etiqueta="Tipo de empleado" {...e.para('tipo')}><Seleccion valor={f.tipo} onCambiar={(v) => pon({ tipo: v as EmpleadoEntrada['tipo'] })}
        opciones={TIPOS_EMPLEADO.map(([k, n]) => ({ valor: String(k), etiqueta: n }))} /></CampoControl>
      <CampoControl etiqueta="Fecha de ingreso *" {...e.para('ingreso')}>{txt('ingreso', 10, 'date')}</CampoControl>
      <CampoControl etiqueta="Departamento" {...e.para('departamento_id')}>{sel('departamento_id', est?.departamentos ?? [], 'Sin departamento')}</CampoControl>
      <CampoControl etiqueta="Cargo" {...e.para('cargo_id')}>{sel('cargo_id', est?.cargos ?? [], 'Sin cargo', { nivel_id: null })}</CampoControl>
      <CampoControl etiqueta="Nivel salarial" {...e.para('nivel_id')}>{sel('nivel_id', (cargo?.niveles ?? []).map((n) => ({ id: n.id, nombre: `${n.nivel}: ${money(n.minimo)} a ${money(n.maximo)}` })),
        cargo?.niveles.length ? 'Sin nivel' : 'El cargo no tiene escala')}</CampoControl>
      <CampoControl etiqueta="Centro de costo" {...e.para('centro_costo_id')}>{sel('centro_costo_id', (est?.centros ?? []).map((c) => ({ id: c.id, nombre: `${c.codigo} · ${c.nombre}` })), 'Sin centro de costo')}</CampoControl>
      {!ficha && <CampoControl etiqueta="Salario mensual de ingreso" {...e.para('salario')}>
        <Campo claseEntrada="tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" value={f.salario ?? ''}
          onChange={(x) => pon({ salario: x.target.value === '' ? undefined : Number(x.target.value) })} /></CampoControl>}
    </div>
    {fuera && <Aviso tono="aviso" icono="triangle-alert">El salario queda {fuera === 'bajo' ? 'por debajo' : 'por encima'} de la escala del nivel.</Aviso>}
    <Casilla checked={!!f.socio} onCheckedChange={(v) => pon({ socio: v === true })} etiqueta="Socio o dueño que trabaja y cobra salario"
      ayuda="Cuenta como trabajador para el tamaño de la empresa y cotiza como cualquier empleado." />
  </>);
}

export function SecEnlaces(p: PropsSeccion) {
  const { f, e } = p, { sel } = useCampos(p);
  const { datos: enl } = useConsulta(CLAVE_ENLACES, enlaces);
  const usuarios = useMemo(() => enl?.usuarios.filter((u) => u.detalle !== 'Ya enlazado' || u.id === f.usuario_id) ?? [], [enl, f.usuario_id]);
  const medicos = useMemo(() => enl?.medicos.filter((m) => m.detalle !== 'Ya enlazado' || m.id === f.medico_id) ?? [], [enl, f.medico_id]);
  return (<>
    <h3 className={TITULO}><Icono n="link" /> Enlaces</h3>
    <div className={CAMPOS}>
      <CampoControl etiqueta="Usuario de Ecognia" {...e.para('usuario_id')}>{sel('usuario_id', usuarios, 'Sin usuario')}</CampoControl>
      <CampoControl etiqueta="Ficha de médico" {...e.para('medico_id')}>{sel('medico_id', medicos, 'No es médico')}</CampoControl>
    </div>
  </>);
}

export function SecPago(p: PropsSeccion) {
  const { f, pon, e, ficha } = p, { txt } = useCampos(p);
  return (<>
    <h3 className={TITULO}><Icono n="landmark" /> Pago</h3>
    <div className={CAMPOS}>
      <CampoControl etiqueta="Forma de pago" {...e.para('forma_pago')}><Seleccion valor={f.forma_pago} onCambiar={(v) => pon({ forma_pago: v as EmpleadoEntrada['forma_pago'] })}
        opciones={FORMAS_PAGO.map(([k, n]) => ({ valor: String(k), etiqueta: n }))} /></CampoControl>
      <CampoControl etiqueta="Banco" {...e.para('banco')}>{txt('banco', 80)}</CampoControl>
      <CampoControl etiqueta="Tipo de cuenta" {...e.para('tipo_cuenta')}><Seleccion valor={String(f.tipo_cuenta ?? '')} onCambiar={(v) => pon({ tipo_cuenta: (v || null) as EmpleadoEntrada['tipo_cuenta'] })}
        opciones={[{ valor: '', etiqueta: 'Sin indicar' }, { valor: 'ahorro', etiqueta: 'Ahorro' }, { valor: 'corriente', etiqueta: 'Corriente' }]} /></CampoControl>
      <CampoControl etiqueta={ficha?.cuenta ? `Cuenta (guardada: ${ficha.cuenta})` : 'Número de cuenta'} {...e.para('cuenta')}>
        <Campo claseEntrada="tabular-nums" inputMode="numeric" autoComplete="off" maxLength={30} value={f.cuenta ?? ''}
          placeholder={ficha?.cuenta ? 'Escribe solo para cambiarla' : undefined} onChange={(x) => pon({ cuenta: x.target.value })} /></CampoControl>
    </div>
  </>);
}

export function SecNotas({ f, pon, e }: PropsSeccion) {
  return <CampoControl etiqueta="Notas" {...e.para('notas')}><CampoArea claseEntrada="w-full" maxLength={1000} rows={3} value={f.notas ?? ''} onChange={(x) => pon({ notas: x.target.value })} /></CampoControl>;
}
