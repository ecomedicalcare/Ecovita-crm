import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EntradaMedico, Horario, OpcionesMedicos, UsuarioVinculable } from '@ecovita/shared';
import { cedulaValida } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoArea, Fecha, Interruptor, Modal, Rotulo, Seleccion, toast } from '@/kit';
import { CAMPOS, GRUPO, LEYENDA } from './clases';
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
  const [cedTocada, setCedTocada] = useState(false);
  const [faltan, setFaltan] = useState(false);
  const errCedula = cedTocada && d.cedula && cedulaValida(d.cedula) === false ? 'La cédula no es válida: revisa el dígito verificador.' : null;
  const vincula = op.perm.admin && !pedido?.propio;
  const set = <K extends keyof typeof VACIO>(k: K, v: (typeof VACIO)[K]) => setD((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!pedido) return;
    setD({ ...VACIO, usuarioId: pedido.usuario ?? null });
    setCedTocada(false);
    setFaltan(false);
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
    if (!d.nombre.trim() || !d.apellido.trim()) {
      // BTN-003: marca el campo vacío y lleva el foco al primero, además del aviso
      setFaltan(true);
      document.getElementById(d.nombre.trim() ? 'md-apellido' : 'md-nombre')?.focus();
      return toast('warn', 'Nombre y apellido son obligatorios.');
    }
    if (d.cedula && cedulaValida(d.cedula) === false) return (setCedTocada(true), toast('warn', 'La cédula no es válida: revisa el dígito verificador.'));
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
  const campo = (k: keyof typeof VACIO, l: string, o: React.InputHTMLAttributes<HTMLInputElement> & { error?: string | null; ayuda?: string; className?: string } = {}) => {
    const { required, ...resto } = o;
    return <Campo etiqueta={l} obligatorio={required} value={String(d[k] ?? '')} onChange={(e) => set(k, e.target.value as never)} {...resto} />;
  };
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} titulo={titulo} icono="stethoscope" tamano="lg" onSubmit={guardar}
      subtitulo={pedido?.propio ? 'Quedará vinculado a tu usuario.' : pedido?.id ? undefined : 'Registra un médico del centro y, si tiene cuenta, vincúlalo a su usuario.'}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>{pedido?.id ? 'Guardar cambios' : pedido?.propio ? 'Crear mi perfil' : 'Registrar médico'}</Boton></>}>
      <div className="flex flex-col gap-6">
        <fieldset className={GRUPO}><legend className={LEYENDA}>Datos personales</legend>
          <div className={CAMPOS}>
            {campo('nombre', 'Nombre', { required: true, maxLength: 80, autoFocus: true, id: 'md-nombre', error: faltan && !d.nombre.trim() ? 'Escribe el nombre.' : null })}
            {campo('apellido', 'Apellido', { required: true, maxLength: 80, id: 'md-apellido', error: faltan && !d.apellido.trim() ? 'Escribe el apellido.' : null })}
            {campo('cedula', 'Cédula', { maxLength: 20, inputMode: 'numeric', placeholder: '001-0000000-0', error: errCedula, onBlur: () => setCedTocada(true) })}
            <div className="flex min-w-0 flex-col gap-2"><Rotulo>Sexo</Rotulo>
              <Alternar etiqueta="Sexo" valor={d.sexo === 'F' ? 'F' : 'M'} onCambiar={(v) => set('sexo', v === 'F' ? 'F' : 'M')}
                opciones={[{ valor: 'F', etiqueta: 'Femenino', icono: 'venus' }, { valor: 'M', etiqueta: 'Masculino', icono: 'mars' }]} /></div>
            <Fecha etiqueta="Fecha de nacimiento" nacimiento max={new Date().toISOString().slice(0, 10)} valor={d.fechaNacimiento ?? ''} onCambiar={(v) => set('fechaNacimiento', v)} />
          </div>
        </fieldset>
        <fieldset className={GRUPO}><legend className={LEYENDA}>Datos profesionales</legend>
          <div className={CAMPOS}>
            <Seleccion etiqueta="Especialidad" valor={String(d.especialidadId ?? '')} onCambiar={(v) => set('especialidadId', Number(v) || null)}
              opciones={[{ valor: '', etiqueta: 'Sin especialidad' }, ...op.especialidades.filter((x) => x.activo || x.id === d.especialidadId).map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />
            {campo('subespecialidad', 'Subespecialidad', { maxLength: 100 })}
            {campo('consultorio', 'Consultorio', { maxLength: 80, placeholder: 'Consultorio 2' })}
            {campo('exequatur', 'Exequátur', { maxLength: 30, ayuda: 'No se puede repetir entre médicos.' })}
            {campo('cmd', 'CMD', { maxLength: 30 })}
          </div>
        </fieldset>
        <fieldset className={GRUPO}><legend className={LEYENDA}>Contacto</legend>
          <div className={CAMPOS}>
            {campo('email', 'Correo', { type: 'email', name: 'email', maxLength: 100 })}
            {campo('telefono', 'Teléfono', { type: 'tel', name: 'telefono', maxLength: 30, inputMode: 'tel' })}
            {campo('telefonoAlt', 'Teléfono alterno', { maxLength: 30, inputMode: 'tel' })}
            {campo('direccion', 'Dirección', { maxLength: 255, className: 'col-span-full' })}
          </div>
        </fieldset>
        {vincula && (
          <fieldset className={GRUPO}><legend className={LEYENDA}>Usuario de acceso</legend>
            <Seleccion etiqueta="Vincular con el usuario" valor={String(d.usuarioId ?? '')} onCambiar={(v) => elegirUsuario(Number(v) || null)}
              ayuda="El médico vinculado ve su consultorio, sus pacientes y sus honorarios (Mis honorarios), y firma con su usuario. Se ve en Usuarios y en su perfil."
              opciones={[{ valor: '', etiqueta: 'Sin usuario' }, ...usrs.map((u) => ({ valor: String(u.id), etiqueta: `${u.nombre}${u.rol ? ` · ${u.rol}` : ''}` }))]} />
            {!pedido?.id && !op.mio && <Interruptor etiqueta="Este perfil soy yo (vincular a mi usuario)" checked={d.soyYo} onChange={(e) => set('soyYo', e.target.checked)} />}
          </fieldset>
        )}
        <fieldset className={GRUPO}><legend className={LEYENDA}>Horario de atención</legend><HorarioEditor valor={d.horarios} onCambiar={(h) => set('horarios', h)} /></fieldset>
        <CampoArea etiqueta="Notas internas" rows={2} maxLength={3000} contador="cerca" value={d.notas} onChange={(e) => set('notas', e.target.value)} />
      </div>
    </Modal>
  );
}

function partirNombre(completo: string) {
  const p = completo.trim().split(/\s+/);
  return p.length > 1 ? { nombre: p.slice(0, Math.ceil(p.length / 2)).join(' '), apellido: p.slice(Math.ceil(p.length / 2)).join(' ') } : { nombre: completo.trim(), apellido: '' };
}
