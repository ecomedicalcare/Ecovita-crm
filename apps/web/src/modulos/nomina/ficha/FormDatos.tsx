import { cloneElement, isValidElement, useId, useMemo, useState, type ReactNode } from 'react';
import {
  FORMAS_PAGO, TIPOS_EMPLEADO, empleadoSchema, fueraDeEscala, type EmpleadoEntrada, type FichaEmpleado,
} from '@ecovita/shared';
import { Icono, money, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_ENLACES, CLAVE_ESTRUCTURA, enlaces, estructura, guardarEmpleado } from '../api';
import { CAMPOS, TITULO } from '../clases';

/**
 * Datos del empleado (nom-1): persona, puesto, enlaces con Usuarios y Médicos, pago y contacto de emergencia. La misma
 * validación que la API (empleadoSchema de shared). Al crear se pide el salario de ingreso; después el salario se cambia en
 * su pestaña, con historial. La cuenta del banco nunca vuelve a la pantalla: se ve «•••• 1234» y solo se escribe para cambiarla.
 */
export const FORM_DATOS = 'form-datos-empleado';
const VACIO: EmpleadoEntrada = { nombres: '', apellidos: '', documento: '', ingreso: new Date().toLocaleDateString('en-CA'), tipo: 'fijo', forma_pago: 'transferencia' };

/** Etiqueta unida al control por htmlFor: si el control va dentro del <label>, su nombre accesible arrastra las opciones. */
export function Campo({ etiqueta, children, ancho }: { etiqueta: ReactNode; children: ReactNode; ancho?: boolean }) {
  const id = useId();
  const control = isValidElement<{ id?: string }>(children) ? cloneElement(children, { id }) : children;
  return <div className={`ck-field${ancho ? ' sm:col-span-2' : ''}`}><label className="ck-label" htmlFor={id}>{etiqueta}</label>{control}</div>;
}

function desdeFicha(f: FichaEmpleado): EmpleadoEntrada {
  const { estado: _e, salida: _s, motivo_salida: _m, ...d } = f.datos;
  return { ...d, cuenta: '' };
}

export function FormDatos({ ficha, alGuardar, setOcupado, editar = true }: { ficha: FichaEmpleado | null; alGuardar: (id: number) => void; setOcupado: (v: boolean) => void; editar?: boolean }) {
  const [f, setF] = useState<EmpleadoEntrada>(() => (ficha ? desdeFicha(ficha) : VACIO));
  const [error, setError] = useState<{ campo: string; msg: string } | null>(null);
  const { datos: est } = useConsulta(CLAVE_ESTRUCTURA, estructura);
  const { datos: enl } = useConsulta(CLAVE_ENLACES, enlaces);
  const pon = (x: Partial<EmpleadoEntrada>) => setF((a) => ({ ...a, ...x }));
  const num = (v: string) => (v ? Number(v) : null);
  const cargo = est?.cargos.find((c) => c.id === f.cargo_id);
  const nivel = cargo?.niveles.find((n) => n.id === f.nivel_id) ?? null;
  const fuera = f.salario !== undefined && !ficha ? fueraDeEscala(f.salario, nivel) : null;
  const usuarios = useMemo(() => enl?.usuarios.filter((u) => u.detalle !== 'Ya enlazado' || u.id === f.usuario_id) ?? [], [enl, f.usuario_id]);
  const medicos = useMemo(() => enl?.medicos.filter((m) => m.detalle !== 'Ya enlazado' || m.id === f.medico_id) ?? [], [enl, f.medico_id]);

  const guardar = async () => {
    const r = empleadoSchema.safeParse(f);
    if (!r.success) { const e = r.error.issues[0]!; setError({ campo: String(e.path[0]), msg: e.message }); return; }
    setError(null);
    setOcupado(true);
    try { const x = await guardarEmpleado(f); toast('ok', x.mensaje); alGuardar(x.id ?? ficha?.datos.id ?? 0); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const txt = (k: keyof EmpleadoEntrada, max = 120, tipo = 'text') => (
    <input className="ck-input" type={tipo} maxLength={max} value={String(f[k] ?? '')} aria-invalid={error?.campo === k || undefined}
      onChange={(e) => pon({ [k]: e.target.value } as Partial<EmpleadoEntrada>)} />);
  const sel = (k: 'departamento_id' | 'cargo_id' | 'nivel_id' | 'centro_costo_id' | 'usuario_id' | 'medico_id', ops: { id: number; nombre: string }[], vacio: string, extra?: Partial<EmpleadoEntrada>) => (
    <select className="ck-select w-full" value={f[k] ?? ''} onChange={(e) => pon({ [k]: num(e.target.value), ...extra })}>
      <option value="">{vacio}</option>{ops.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select>);

  return (
    // Sin permiso de editar, la ficha se lee pero no se cambia (y Enter no envía nada).
    <form id={FORM_DATOS} noValidate onSubmit={(e) => { e.preventDefault(); if (editar) void guardar(); }}>
      <fieldset disabled={!editar} className="ck-apilado m-0 min-w-0 border-0 p-0">
      {error && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert"><Icono n="circle-alert" /> {error.msg}</p>}
      <h3 className={TITULO}><Icono n="user-round" /> Persona</h3>
      <div className={CAMPOS}>
        <Campo etiqueta="Nombres *">{txt('nombres')}</Campo>
        <Campo etiqueta="Apellidos *">{txt('apellidos')}</Campo>
        <Campo etiqueta="Cédula o pasaporte *">{txt('documento', 30)}</Campo>
        <Campo etiqueta="Código">{txt('codigo', 20)}</Campo>
        <Campo etiqueta="Sexo"><select className="ck-select w-full" value={f.sexo ?? ''} onChange={(e) => pon({ sexo: (e.target.value || null) as EmpleadoEntrada['sexo'] })}>
          <option value="">Sin indicar</option><option value="F">Femenino</option><option value="M">Masculino</option></select></Campo>
        <Campo etiqueta="Fecha de nacimiento">{txt('nacimiento', 10, 'date')}</Campo>
        <Campo etiqueta="Teléfono">{txt('telefono', 40, 'tel')}</Campo>
        <Campo etiqueta="Correo">{txt('correo', 200, 'email')}</Campo>
        <Campo etiqueta="Dirección" ancho>{txt('direccion', 300)}</Campo>
        <Campo etiqueta="NSS (seguridad social)">{txt('nss', 30)}</Campo>
      </div>
      <h3 className={TITULO}><Icono n="briefcase-business" /> Puesto</h3>
      <div className={CAMPOS}>
        <Campo etiqueta="Tipo de empleado"><select className="ck-select w-full" value={f.tipo} onChange={(e) => pon({ tipo: e.target.value as EmpleadoEntrada['tipo'] })}>
          {TIPOS_EMPLEADO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
        <Campo etiqueta="Fecha de ingreso *">{txt('ingreso', 10, 'date')}</Campo>
        <Campo etiqueta="Departamento">{sel('departamento_id', est?.departamentos ?? [], 'Sin departamento')}</Campo>
        <Campo etiqueta="Cargo">{sel('cargo_id', est?.cargos ?? [], 'Sin cargo', { nivel_id: null })}</Campo>
        <Campo etiqueta="Nivel salarial">{sel('nivel_id', (cargo?.niveles ?? []).map((n) => ({ id: n.id, nombre: `${n.nivel}: ${money(n.minimo)} a ${money(n.maximo)}` })),
          cargo?.niveles.length ? 'Sin nivel' : 'El cargo no tiene escala')}</Campo>
        <Campo etiqueta="Centro de costo">{sel('centro_costo_id', (est?.centros ?? []).map((c) => ({ id: c.id, nombre: `${c.codigo} · ${c.nombre}` })), 'Sin centro de costo')}</Campo>
        {!ficha && <Campo etiqueta="Salario mensual de ingreso">
          <input className="ck-input tabular-nums" type="number" min={0} step="0.01" value={f.salario ?? ''}
            onChange={(e) => pon({ salario: e.target.value === '' ? undefined : Number(e.target.value) })} /></Campo>}
      </div>
      {fuera && <p className="ck-tag ck-tag--warn m-0 self-start"><Icono n="triangle-alert" /> El salario queda {fuera === 'bajo' ? 'por debajo' : 'por encima'} de la escala del nivel.</p>}
      <Casilla checked={!!f.socio} onCheckedChange={(v) => pon({ socio: v === true })} etiqueta="Socio o dueño que trabaja y cobra salario"
        ayuda="Cuenta como trabajador para el tamaño de la empresa y cotiza como cualquier empleado." />
      <h3 className={TITULO}><Icono n="link" /> Enlaces</h3>
      <div className={CAMPOS}>
        <Campo etiqueta="Usuario de Ecognia">{sel('usuario_id', usuarios, 'Sin usuario')}</Campo>
        <Campo etiqueta="Ficha de médico">{sel('medico_id', medicos, 'No es médico')}</Campo>
      </div>
      <h3 className={TITULO}><Icono n="landmark" /> Pago</h3>
      <div className={CAMPOS}>
        <Campo etiqueta="Forma de pago"><select className="ck-select w-full" value={f.forma_pago} onChange={(e) => pon({ forma_pago: e.target.value as EmpleadoEntrada['forma_pago'] })}>
          {FORMAS_PAGO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
        <Campo etiqueta="Banco">{txt('banco', 80)}</Campo>
        <Campo etiqueta="Tipo de cuenta"><select className="ck-select w-full" value={f.tipo_cuenta ?? ''} onChange={(e) => pon({ tipo_cuenta: (e.target.value || null) as EmpleadoEntrada['tipo_cuenta'] })}>
          <option value="">Sin indicar</option><option value="ahorro">Ahorro</option><option value="corriente">Corriente</option></select></Campo>
        <Campo etiqueta={ficha?.cuenta ? `Cuenta (guardada: ${ficha.cuenta})` : 'Número de cuenta'}>
          <input className="ck-input tabular-nums" inputMode="numeric" autoComplete="off" maxLength={30} value={f.cuenta ?? ''}
            placeholder={ficha?.cuenta ? 'Escribe solo para cambiarla' : undefined} onChange={(e) => pon({ cuenta: e.target.value })} /></Campo>
      </div>
      <h3 className={TITULO}><Icono n="phone-call" /> Contacto de emergencia</h3>
      <div className={CAMPOS}>
        <Campo etiqueta="Nombre">{txt('emergencia_nombre')}</Campo>
        <Campo etiqueta="Teléfono">{txt('emergencia_telefono', 40, 'tel')}</Campo>
        <Campo etiqueta="Parentesco">{txt('emergencia_parentesco', 40)}</Campo>
      </div>
      <Campo etiqueta="Notas"><textarea className="ck-textarea w-full" maxLength={1000} rows={3} value={f.notas ?? ''} onChange={(e) => pon({ notas: e.target.value })} /></Campo>
      </fieldset>
    </form>
  );
}
