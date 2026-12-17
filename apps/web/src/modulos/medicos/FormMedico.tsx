import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EntradaMedico, Horario, OpcionesMedicos, UsuarioVinculable } from '@ecovita/shared';
import { cedulaValida } from '@ecovita/shared';
import { Boton, Interruptor, Modal, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { crear, editar, medico, refrescar, usuarios } from './api';
import { HorarioEditor, cruces } from './HorarioEditor';

/**
 * Modal «Nuevo médico» / «Crear mi perfil de médico» / «Editar perfil» (mdFormModal). Vincular con un usuario del CRM: solo
 * el superadmin; al elegirlo se completan el nombre y el correo que falten (conexión con Usuarios). `usuario` llega desde
 * Usuarios o Mi perfil para crear el perfil de esa cuenta.
 */
export interface PedidoForm { id: number | null; propio?: boolean; usuario?: number }
const VACIO: EntradaMedico & { horarios: Horario[] } = {
  nombre: '', apellido: '', cedula: '', sexo: 'M', fechaNacimiento: '', exequatur: '', cmd: '', especialidadId: null, subespecialidad: '', consultorio: '',
  email: '', telefono: '', telefonoAlt: '', direccion: '', notas: '', horarios: [], usuarioId: null, soyYo: false,
};

export function FormMedico({ pedido, op, onCerrar }: { pedido: PedidoForm | null; op: OpcionesMedicos; onCerrar: () => void }) {
  const navegar = useNavigate();
  const [d, setD] = useState(VACIO);
  const [usrs, setUsrs] = useState<UsuarioVinculable[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const vincula = op.perm.admin && !pedido?.propio;
  const set = <K extends keyof typeof VACIO>(k: K, v: (typeof VACIO)[K]) => setD((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!pedido) return;
    setD({ ...VACIO, usuarioId: pedido.usuario ?? null });
    if (pedido.id)
      void medico(pedido.id).then((m) => setD({
        nombre: m.nombre, apellido: m.apellido, cedula: m.cedula ?? '', sexo: m.sexo === 'F' ? 'F' : 'M', fechaNacimiento: m.fechaNacimiento ?? '', exequatur: m.exequatur ?? '',
        cmd: m.cmd ?? '', especialidadId: m.especialidadId, subespecialidad: m.subespecialidad ?? '', consultorio: m.consultorio ?? '', email: m.email ?? '', telefono: m.telefono ?? '',
        telefonoAlt: m.telefonoAlt ?? '', direccion: m.direccion ?? '', notas: m.notas ?? '', horarios: m.horarios, usuarioId: m.usuarioId, soyYo: false,
      })).catch((e: Error) => toast('error', e.message));
    if (op.perm.admin && !pedido.propio) void usuarios(pedido.id ?? 0).then((u) => {
      setUsrs(u);
      const elegido = u.find((x) => x.id === pedido.usuario);
      if (elegido && !pedido.id) setD((x) => ({ ...x, ...partirNombre(elegido.nombre), email: elegido.email }));
    }).catch(() => setUsrs([]));
  }, [pedido, op.perm.admin]);

  const elegirUsuario = (id: number | null) => {
    const u = usrs.find((x) => x.id === id);
    setD((x) => ({ ...x, usuarioId: id, ...(u && !x.nombre && !x.apellido ? partirNombre(u.nombre) : {}), ...(u && !x.email ? { email: u.email } : {}) }));
  };

  const guardar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!d.nombre.trim() || !d.apellido.trim()) return toast('warn', 'Nombre y apellido son obligatorios.');
    if (d.cedula && cedulaValida(d.cedula) === false) return toast('warn', 'La cédula no es válida (revisa el dígito verificador).');
    if (cruces(d.horarios)) return toast('warn', 'Revisa el horario: hay bloques que se cruzan o terminan antes de empezar.');
    setOcupado(true);
    try {
      const datos: EntradaMedico = { ...d, ...(vincula ? {} : { usuarioId: undefined }) };
      const r = pedido?.id ? await editar(pedido.id, datos) : await crear(datos);
      if (!r.success) return toast('error', r.error);
      toast('ok', r.mensaje);
      refrescar(r.id);
      onCerrar();
      if (!pedido?.id && r.id) navegar(`/medicos/${r.id}`);
    } catch (err) {
      toast('error', err instanceof ErrorApi ? err.message : 'No se pudo guardar.');
    } finally {
      setOcupado(false);
    }
  };

  const titulo = pedido?.id ? 'Editar perfil' : pedido?.propio ? 'Crear mi perfil de médico' : 'Nuevo médico';
  const campo = (k: keyof typeof VACIO, l: string, o: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="ck-field"><label className="ck-label" htmlFor={`mdF-${k}`}>{l}{o.required && <span className="req"> *</span>}</label>
      <input id={`mdF-${k}`} className="ck-input" value={String(d[k] ?? "")} onChange={(e) => set(k, e.target.value as never)} {...o} /></div>
  );
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} titulo={titulo} icono="stethoscope" tamano="lg" onSubmit={guardar}
      subtitulo={pedido?.propio ? 'Quedará vinculado a tu usuario.' : pedido?.id ? undefined : 'Registra un médico del centro y, si tiene cuenta, vincúlalo a su usuario.'}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>{pedido?.id ? 'Guardar cambios' : pedido?.propio ? 'Crear mi perfil' : 'Registrar médico'}</Boton></>}>
      <fieldset className="ck-fieldset"><legend>Datos personales</legend>
        <div className="ck-grid ck-grid--3">
          {campo('nombre', 'Nombre', { required: true, maxLength: 80, autoFocus: true })}
          {campo('apellido', 'Apellido', { required: true, maxLength: 80 })}
          {campo('cedula', 'Cédula', { maxLength: 20, inputMode: 'numeric', placeholder: '001-0000000-0' })}
          <div className="ck-field"><span className="ck-label">Sexo</span>
            <div className="ck-chips" role="radiogroup" aria-label="Sexo">
              {([['F', 'Femenino', 'venus'], ['M', 'Masculino', 'mars']] as const).map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={d.sexo === v} className={`ck-chip${d.sexo === v ? ' is-active' : ''}`} onClick={() => set('sexo', v)}>{l}</button>
              ))}
            </div></div>
          {campo('fechaNacimiento', 'Fecha de nacimiento', { type: 'date', max: new Date().toISOString().slice(0, 10) })}
        </div>
      </fieldset>
      <fieldset className="ck-fieldset"><legend>Datos profesionales</legend>
        <div className="ck-grid ck-grid--3">
          <div className="ck-field"><label className="ck-label" htmlFor="mdF-esp">Especialidad</label>
            <select id="mdF-esp" className="ck-select" value={String(d.especialidadId ?? '')} onChange={(e) => set('especialidadId', Number(e.target.value) || null)}>
              <option value="">Sin especialidad</option>
              {op.especialidades.filter((x) => x.activo || x.id === d.especialidadId).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select></div>
          {campo('subespecialidad', 'Subespecialidad', { maxLength: 100 })}
          {campo('consultorio', 'Consultorio', { maxLength: 80, placeholder: 'Consultorio 2' })}
          {campo('exequatur', 'Exequátur', { maxLength: 30 })}
          {campo('cmd', 'CMD', { maxLength: 30 })}
        </div>
      </fieldset>
      <fieldset className="ck-fieldset"><legend>Contacto</legend>
        <div className="ck-grid ck-grid--3">
          {campo('email', 'Correo', { type: 'email', maxLength: 100 })}
          {campo('telefono', 'Teléfono', { maxLength: 30, inputMode: 'tel' })}
          {campo('telefonoAlt', 'Teléfono alterno', { maxLength: 30, inputMode: 'tel' })}
          <div className="ck-span-all">{campo('direccion', 'Dirección', { maxLength: 255 })}</div>
        </div>
      </fieldset>
      {vincula && (
        <fieldset className="ck-fieldset"><legend>Usuario de acceso</legend>
          <div className="ck-grid">
            <div className="ck-field"><label className="ck-label" htmlFor="mdF-usr">Vincular con el usuario</label>
              <select id="mdF-usr" className="ck-select" value={d.usuarioId ?? ''} onChange={(e) => elegirUsuario(Number(e.target.value) || null)}>
                <option value="">Sin usuario</option>
                {usrs.map((u) => <option key={u.id} value={u.id}>{u.nombre}{u.rol ? ` · ${u.rol}` : ''}</option>)}
              </select>
              <span className="ck-hint">El médico vinculado ve su consultorio, sus pacientes y sus honorarios (Mis honorarios), y firma con su usuario. Se ve en Usuarios y en su perfil.</span></div>
            {!pedido?.id && !op.mio && <Interruptor etiqueta="Este perfil soy yo (vincular a mi usuario)" checked={d.soyYo} onChange={(e) => set('soyYo', e.target.checked)} />}
          </div>
        </fieldset>
      )}
      <fieldset className="ck-fieldset"><legend>Horario de atención</legend><HorarioEditor valor={d.horarios} onCambiar={(h) => set('horarios', h)} /></fieldset>
      <div className="ck-field"><label className="ck-label" htmlFor="mdF-notas">Notas internas</label>
        <textarea id="mdF-notas" className="ck-textarea" rows={2} maxLength={3000} value={d.notas} onChange={(e) => set('notas', e.target.value)} /></div>
    </Modal>
  );
}

function partirNombre(completo: string) {
  const p = completo.trim().split(/\s+/);
  return p.length > 1 ? { nombre: p.slice(0, Math.ceil(p.length / 2)).join(' '), apellido: p.slice(Math.ceil(p.length / 2)).join(' ') } : { nombre: completo.trim(), apellido: '' };
}
