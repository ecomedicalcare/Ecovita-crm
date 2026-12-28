import { useEffect, useState } from 'react';
import type { FilaUsuario, NuevoUsuario } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { SeccionFormulario } from '@/components/ecognia/Formulario';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { Boton, BotonIcono, Campo, Icono, Modal, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { CampoPassword } from '../perfil/seguridad/CampoPassword';
import * as api from './api';

/**
 * Nuevo / editar usuario (guUserModal): datos (el usuario se sugiere del nombre y se revisa si está libre), rol y, al
 * crear, cómo entrará la primera vez: invitación por correo (recomendado) o contraseña temporal (generada, copiable,
 * con el medidor de la política). Al editar no se toca la contraseña: va en el menú de acciones.
 */
interface Props {
  abierto: boolean;
  editando: FilaUsuario | null;
  requisitos: Record<string, [string, number | boolean]>;
  onCerrar: () => void;
  /** Guardado: mensaje del servidor y, si se creó, el id nuevo. */
  onListo: (mensaje: string, nuevo?: { id: number; rol: string; nombre: string }) => void;
}
type Disp = '' | 'ok' | 'err';
const VACIO = { nombre: '', username: '', email: '', telefono: '', rol: 'editor', modo: 'invitacion' as 'invitacion' | 'temporal', password: '' };

/** Sugerencia de usuario a partir del nombre: «Dra. Ana María Pérez» → «aperez». */
const sugerir = (n: string) => {
  const p = n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(dr|dra|lic|ing)\.?\s+/g, '').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '';
  return (p.length > 1 ? p[0]![0]! + p[p.length > 2 ? p.length - 2 : 1] : p[0]!).replace(/[^a-z0-9._]/g, '').slice(0, 30);
};

export function ModalUsuario({ abierto, editando, requisitos, onCerrar, onListo }: Props) {
  const [f, setF] = useState(VACIO);
  const [disp, setDisp] = useState<{ username: Disp; email: Disp }>({ username: '', email: '' });
  const [ocupado, setOcupado] = useState(false);
  const e = editando;

  useEffect(() => {
    if (!abierto) return;
    setF(e ? { ...VACIO, nombre: e.nombre, username: e.username, email: e.email, telefono: e.telefono, rol: e.rol } : VACIO);
    setDisp({ username: '', email: '' });
    window.setTimeout(() => document.getElementById('guUNombre')?.focus(), 120);
  }, [abierto, e]);

  const revisar = async (campo: 'username' | 'email', valor: string) => {
    if (!valor.trim()) return setDisp((d) => ({ ...d, [campo]: '' }));
    try {
      const r = await api.disponible(campo, valor, e?.id ?? 0);
      setDisp((d) => ({ ...d, [campo]: r.disponible ? 'ok' : 'err' }));
    } catch {
      /* sin red: lo valida el servidor al guardar */
    }
  };
  const generar = async () => {
    try {
      setF((x) => ({ ...x, password: '' }));
      const pwd = await api.generarPassword();
      setF((x) => ({ ...x, password: pwd }));
    } catch {
      toast('error', 'No se pudo generar la contraseña.');
    }
  };
  const elegirModo = (modo: 'invitacion' | 'temporal') => {
    setF((x) => ({ ...x, modo }));
    if (modo === 'temporal' && !f.password) void generar();
  };

  const guardar = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (!f.nombre.trim() || !f.email.trim() || (!e && !/^[a-zA-Z0-9._]{3,40}$/.test(f.username))) {
      // El foco va al primer campo obligatorio que falta (BTN-3, 26-dic-2026)
      document.querySelector<HTMLInputElement>('[role="dialog"] input:required:invalid, [role="dialog"] input[aria-invalid="true"]')?.focus();
      return toast('warn', 'Revisa nombre, usuario y correo.');
    }
    setOcupado(true);
    try {
      if (e) {
        const r = await api.guardar(e.id, { nombre: f.nombre, email: f.email, telefono: f.telefono, rol: f.rol });
        if (!r.success) return toast('error', r.error);
        onListo(f.rol !== e.rol ? 'Datos guardados. Se aplicó la plantilla de permisos del nuevo rol.' : 'Datos guardados.');
      } else {
        const r = await api.crear({ ...f, rol: f.rol as NuevoUsuario['rol'] });
        if (!r.success) return toast('error', r.error);
        onListo(r.mensaje, { id: r.id, rol: f.rol, nombre: f.nombre });
      }
    } catch (err) {
      // La API ya dice qué falta (FRM-011); sin respuesta, el mensaje de conexión de lib/api
      toast('error', (err as Error).message || 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };

  /** Ayuda del campo o, tras revisarlo en el servidor, «Disponible» / el error (con el borde en verde o en rojo). */
  const revision = (campo: 'username' | 'email', base: string) => ({
    ayuda: disp[campo] === 'ok' ? 'Disponible' : base,
    error: disp[campo] === 'err' ? (campo === 'username' ? 'Ya existe o no es válido' : 'Ya está registrado o no es válido') : undefined,
    claseEntrada: cn(disp[campo] === 'ok' && 'border-ok/60'),
  });
  const leyenda = (icono: string, t: string) => <span className="flex items-center gap-2 [&_svg]:size-4 [&_svg]:text-muted-foreground"><Icono n={icono} /> {t}</span>;
  const temporal = !e && f.modo === 'temporal';

  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={e ? 'Editar usuario' : 'Nuevo usuario'}
      subtitulo={e ? 'Si cambias el rol, se aplica la plantilla de permisos de ese rol. La contraseña se gestiona desde el menú de acciones.' : 'Nadie, ni siquiera tú, conocerá su contraseña si eliges la invitación por correo.'}
      icono={e ? 'user-pen' : 'user-plus'}
      tamano="lg"
      onSubmit={guardar}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono={e ? 'save' : temporal ? 'user-plus' : 'send'} ocupado={ocupado} onClick={() => void guardar()}>
            {e ? 'Guardar cambios' : temporal ? 'Crear usuario' : 'Crear y enviar invitación'}
          </Boton>
        </>
      }
    >
      <div className="grid gap-6">
      <SeccionFormulario titulo={leyenda('id-card', 'Datos')} columnas={2}>
        <Campo id="guUNombre" className="sm:col-span-2" etiqueta="Nombre completo" obligatorio value={f.nombre} maxLength={120} placeholder="Ej.: Dra. Ana María Pérez" onChange={(x) => setF({ ...f, nombre: x.target.value })}
          onBlur={() => { if (!e && !f.username) { const s = sugerir(f.nombre); if (s) { setF((x) => ({ ...x, username: s })); void revisar('username', s); } } }} />
        <Campo etiqueta="Usuario" obligatorio value={f.username} maxLength={40} readOnly={!!e} placeholder="aperez" autoCapitalize="none" spellCheck={false}
          {...revision('username', 'Letras, números, punto o guion bajo. Mínimo 3.')}
          onChange={(x) => setF({ ...f, username: x.target.value })} onBlur={() => !e && void revisar('username', f.username)} />
        <Campo etiqueta="Correo" obligatorio type="email" value={f.email} maxLength={190} placeholder="nombre@ejemplo.com" autoCapitalize="none" spellCheck={false}
          {...revision('email', 'Ahí llegan la invitación y los avisos de seguridad.')}
          onChange={(x) => setF({ ...f, email: x.target.value })} onBlur={() => void revisar('email', f.email)} />
        <Campo etiqueta="Teléfono" type="tel" value={f.telefono} maxLength={20} placeholder="Opcional" onChange={(x) => setF({ ...f, telefono: x.target.value })} />
      </SeccionFormulario>

      <SeccionFormulario titulo={leyenda('shield', 'Rol')}>
        <GrupoOpciones etiqueta="Rol" className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(ROLES_INFO).map(([k, [n, i, , d]]) => (
            <Opcion key={k} seleccionado={f.rol === k} icono={i} detalle={d} onClick={() => setF({ ...f, rol: k })}>{n}</Opcion>
          ))}
        </GrupoOpciones>
        <NotaCampo tono={f.rol === 'superadmin' ? 'aviso' : 'neutro'}>
          {f.rol === 'superadmin' ? 'Tendrá control total, incluida la gestión de usuarios y las reglas de seguridad. Úsalo con mucho cuidado.' : 'Recibirá los permisos por defecto de su rol; puedes ajustarlos después con «Permisos».'}
        </NotaCampo>
      </SeccionFormulario>

      {!e && (
        <SeccionFormulario titulo={leyenda('key-round', '¿Cómo entrará la primera vez?')}>
          <GrupoOpciones etiqueta="Cómo entrará la primera vez" columnas={2} className="grid-cols-1 sm:grid-cols-2">
            {([['invitacion', 'mail-plus', 'Invitación por correo', 'Recomendado. Recibe un enlace (72 h, un solo uso) para elegir su contraseña.'],
              ['temporal', 'key-square', 'Contraseña temporal', 'Se la dices en persona; al entrar el sistema le pide cambiarla.']] as const).map(([v, i, t, d]) => (
              <Opcion key={v} seleccionado={f.modo === v} icono={i} detalle={d} onClick={() => elegirModo(v)}>{t}</Opcion>
            ))}
          </GrupoOpciones>
          {temporal && (
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1"><CampoPassword etiqueta="Contraseña temporal" valor={f.password} onCambiar={(v) => setF({ ...f, password: v })} autoComplete="new-password" requisitos={requisitos} ctx={[f.username, f.email, f.nombre]} /></div>
              <div className="flex gap-1 pt-6">
                <BotonIcono icono="wand-sparkles" etiqueta="Generar una segura" onClick={() => void generar()} />
                <BotonIcono icono="copy" etiqueta="Copiar contraseña" onClick={() => f.password && navigator.clipboard?.writeText(f.password).then(() => toast('ok', 'Copiada.'))} />
              </div>
            </div>
          )}
        </SeccionFormulario>
      )}
      </div>
    </Modal>
  );
}
