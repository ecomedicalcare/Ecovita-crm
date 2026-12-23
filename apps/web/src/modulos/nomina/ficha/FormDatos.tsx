import { useMemo, useState } from 'react';
import {
  FORMAS_PAGO, TIPOS_EMPLEADO, empleadoSchema, fueraDeEscala, type EmpleadoEntrada, type FichaEmpleado,
} from '@ecovita/shared';
import { Campo, CampoControl, Icono, money, toast } from '@/kit';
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
    <Campo type={tipo} maxLength={max} value={String(f[k] ?? '')} aria-invalid={error?.campo === k || undefined}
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
        <CampoControl etiqueta="Nombres *">{txt('nombres')}</CampoControl>
        <CampoControl etiqueta="Apellidos *">{txt('apellidos')}</CampoControl>
        <CampoControl etiqueta="Cédula o pasaporte *">{txt('documento', 30)}</CampoControl>
        <CampoControl etiqueta="Código">{txt('codigo', 20)}</CampoControl>
        <CampoControl etiqueta="Sexo"><select className="ck-select w-full" value={f.sexo ?? ''} onChange={(e) => pon({ sexo: (e.target.value || null) as EmpleadoEntrada['sexo'] })}>
          <option value="">Sin indicar</option><option value="F">Femenino</option><option value="M">Masculino</option></select></CampoControl>
        <CampoControl etiqueta="Fecha de nacimiento">{txt('nacimiento', 10, 'date')}</CampoControl>
        <CampoControl etiqueta="Teléfono">{txt('telefono', 40, 'tel')}</CampoControl>
        <CampoControl etiqueta="Correo">{txt('correo', 200, 'email')}</CampoControl>
        <CampoControl etiqueta="Dirección" ancho>{txt('direccion', 300)}</CampoControl>
        <CampoControl etiqueta="NSS (seguridad social)">{txt('nss', 30)}</CampoControl>
      </div>
      <h3 className={TITULO}><Icono n="briefcase" /> Puesto</h3>
      <div className={CAMPOS}>
        <CampoControl etiqueta="Tipo de empleado"><select className="ck-select w-full" value={f.tipo} onChange={(e) => pon({ tipo: e.target.value as EmpleadoEntrada['tipo'] })}>
          {TIPOS_EMPLEADO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></CampoControl>
        <CampoControl etiqueta="Fecha de ingreso *">{txt('ingreso', 10, 'date')}</CampoControl>
        <CampoControl etiqueta="Departamento">{sel('departamento_id', est?.departamentos ?? [], 'Sin departamento')}</CampoControl>
        <CampoControl etiqueta="Cargo">{sel('cargo_id', est?.cargos ?? [], 'Sin cargo', { nivel_id: null })}</CampoControl>
        <CampoControl etiqueta="Nivel salarial">{sel('nivel_id', (cargo?.niveles ?? []).map((n) => ({ id: n.id, nombre: `${n.nivel}: ${money(n.minimo)} a ${money(n.maximo)}` })),
          cargo?.niveles.length ? 'Sin nivel' : 'El cargo no tiene escala')}</CampoControl>
        <CampoControl etiqueta="Centro de costo">{sel('centro_costo_id', (est?.centros ?? []).map((c) => ({ id: c.id, nombre: `${c.codigo} · ${c.nombre}` })), 'Sin centro de costo')}</CampoControl>
        {!ficha && <CampoControl etiqueta="Salario mensual de ingreso">
          <Campo claseEntrada="tabular-nums" type="number" min={0} step="0.01" value={f.salario ?? ''}
            onChange={(e) => pon({ salario: e.target.value === '' ? undefined : Number(e.target.value) })} /></CampoControl>}
      </div>
      {fuera && <p className="ck-tag ck-tag--warn m-0 self-start"><Icono n="triangle-alert" /> El salario queda {fuera === 'bajo' ? 'por debajo' : 'por encima'} de la escala del nivel.</p>}
      <Casilla checked={!!f.socio} onCheckedChange={(v) => pon({ socio: v === true })} etiqueta="Socio o dueño que trabaja y cobra salario"
        ayuda="Cuenta como trabajador para el tamaño de la empresa y cotiza como cualquier empleado." />
      <h3 className={TITULO}><Icono n="link" /> Enlaces</h3>
      <div className={CAMPOS}>
        <CampoControl etiqueta="Usuario de Ecognia">{sel('usuario_id', usuarios, 'Sin usuario')}</CampoControl>
        <CampoControl etiqueta="Ficha de médico">{sel('medico_id', medicos, 'No es médico')}</CampoControl>
      </div>
      <h3 className={TITULO}><Icono n="landmark" /> Pago</h3>
      <div className={CAMPOS}>
        <CampoControl etiqueta="Forma de pago"><select className="ck-select w-full" value={f.forma_pago} onChange={(e) => pon({ forma_pago: e.target.value as EmpleadoEntrada['forma_pago'] })}>
          {FORMAS_PAGO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></CampoControl>
        <CampoControl etiqueta="Banco">{txt('banco', 80)}</CampoControl>
        <CampoControl etiqueta="Tipo de cuenta"><select className="ck-select w-full" value={f.tipo_cuenta ?? ''} onChange={(e) => pon({ tipo_cuenta: (e.target.value || null) as EmpleadoEntrada['tipo_cuenta'] })}>
          <option value="">Sin indicar</option><option value="ahorro">Ahorro</option><option value="corriente">Corriente</option></select></CampoControl>
        <CampoControl etiqueta={ficha?.cuenta ? `Cuenta (guardada: ${ficha.cuenta})` : 'Número de cuenta'}>
          <Campo claseEntrada="tabular-nums" inputMode="numeric" autoComplete="off" maxLength={30} value={f.cuenta ?? ''}
            placeholder={ficha?.cuenta ? 'Escribe solo para cambiarla' : undefined} onChange={(e) => pon({ cuenta: e.target.value })} /></CampoControl>
      </div>
      <h3 className={TITULO}><Icono n="phone" /> Contacto de emergencia</h3>
      <div className={CAMPOS}>
        <CampoControl etiqueta="Nombre">{txt('emergencia_nombre')}</CampoControl>
        <CampoControl etiqueta="Teléfono">{txt('emergencia_telefono', 40, 'tel')}</CampoControl>
        <CampoControl etiqueta="Parentesco">{txt('emergencia_parentesco', 40)}</CampoControl>
      </div>
      <CampoControl etiqueta="Notas"><textarea className="ck-textarea w-full" maxLength={1000} rows={3} value={f.notas ?? ''} onChange={(e) => pon({ notas: e.target.value })} /></CampoControl>
      </fieldset>
    </form>
  );
}
