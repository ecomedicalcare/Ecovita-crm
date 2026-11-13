import { useEffect, useState } from 'react';
import type { FilaUsuario, NuevoUsuario } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { Boton, BotonIcono, Entrada, Icono, Modal, toast } from '@/kit';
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
    if (!f.nombre.trim() || !f.email.trim() || (!e && !/^[a-zA-Z0-9._]{3,40}$/.test(f.username))) return toast('warn', 'Revisa nombre, usuario y correo.');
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
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };

  const hint = (campo: 'username' | 'email', base: string) =>
    disp[campo] === 'ok' ? <span className="ck-hint is-ok">Disponible</span>
      : disp[campo] === 'err' ? <span className="ck-hint is-err">{campo === 'username' ? 'Ya existe o no es válido' : 'Ya está registrado o no es válido'}</span>
        : <span className="ck-hint">{base}</span>;
  const temporal = !e && f.modo === 'temporal';

  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={e ? 'Editar usuario' : 'Nuevo usuario'}
      subtitulo={e ? 'Si cambias el rol, se aplica la plantilla de permisos de ese rol. La contraseña se gestiona desde el menú de acciones.' : 'Nadie, ni siquiera tú, conocerá su contraseña si eliges la invitación por correo.'}
      icono={e ? 'user-pen' : 'user-plus'}
      tamano="lg"
      acento="#4338ca"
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
      <fieldset className="ck-fieldset">
        <legend><Icono n="id-card" /> Datos</legend>
        <div className="ck-grid ck-grid--2">
          <label className="ck-field ck-span-2">
            <span className="ck-label">Nombre completo <span className="req">*</span></span>
            <Entrada id="guUNombre" value={f.nombre} maxLength={120} placeholder="Ej.: Dra. Ana María Pérez" onChange={(x) => setF({ ...f, nombre: x.target.value })}
              onBlur={() => { if (!e && !f.username) { const s = sugerir(f.nombre); if (s) { setF((x) => ({ ...x, username: s })); void revisar('username', s); } } }} />
          </label>
          <label className="ck-field">
            <span className="ck-label">Usuario <span className="req">*</span></span>
            <Entrada value={f.username} maxLength={40} readOnly={!!e} placeholder="aperez" autoCapitalize="none" spellCheck={false} className={`ck-input${disp.username ? ` is-${disp.username}` : ''}`}
              onChange={(x) => setF({ ...f, username: x.target.value })} onBlur={() => !e && void revisar('username', f.username)} />
            {hint('username', 'Letras, números, punto o guion bajo. Mínimo 3.')}
          </label>
          <label className="ck-field">
            <span className="ck-label">Correo <span className="req">*</span></span>
            <Entrada type="email" value={f.email} maxLength={190} placeholder="nombre@ejemplo.com" autoCapitalize="none" spellCheck={false} className={`ck-input${disp.email ? ` is-${disp.email}` : ''}`}
              onChange={(x) => setF({ ...f, email: x.target.value })} onBlur={() => void revisar('email', f.email)} />
            {hint('email', 'Ahí llegan la invitación y los avisos de seguridad.')}
          </label>
          <label className="ck-field">
            <span className="ck-label">Teléfono</span>
            <Entrada type="tel" value={f.telefono} maxLength={20} placeholder="Opcional" onChange={(x) => setF({ ...f, telefono: x.target.value })} />
          </label>
        </div>
      </fieldset>

      <fieldset className="ck-fieldset">
        <legend><Icono n="shield" /> Rol</legend>
        <div className="eco-gu-opciones">
          {Object.entries(ROLES_INFO).map(([k, [n, i, c, d]]) => (
            <label key={k} className="eco-gu-op" style={{ ['--rc' as string]: c }}>
              <input type="radio" name="rol" value={k} checked={f.rol === k} onChange={() => setF({ ...f, rol: k })} />
              <span><Icono n={i} /><b>{n}</b><small>{d}</small></span>
            </label>
          ))}
        </div>
        <p className={`ck-hint${f.rol === 'superadmin' ? ' is-warn' : ''}`}>
          {f.rol === 'superadmin' ? 'Tendrá control total, incluida la gestión de usuarios y las reglas de seguridad. Úsalo con mucho cuidado.' : 'Recibirá los permisos por defecto de su rol; puedes ajustarlos después con «Permisos».'}
        </p>
      </fieldset>

      {!e && (
        <fieldset className="ck-fieldset">
          <legend><Icono n="key-round" /> ¿Cómo entrará la primera vez?</legend>
          <div className="eco-gu-opciones eco-gu-opciones--2">
            {([['invitacion', 'mail-plus', 'Invitación por correo', 'Recomendado. Recibe un enlace (72 h, un solo uso) para elegir su contraseña.'],
              ['temporal', 'key-square', 'Contraseña temporal', 'Se la dices en persona; al entrar el sistema le pide cambiarla.']] as const).map(([v, i, t, d]) => (
              <label key={v} className="eco-gu-op" style={{ ['--rc' as string]: '#4338ca' }}>
                <input type="radio" name="modo" value={v} checked={f.modo === v} onChange={() => elegirModo(v)} />
                <span><Icono n={i} /><b>{t}</b><small>{d}</small></span>
              </label>
            ))}
          </div>
          {temporal && (
            <div className="eco-gu-temp">
              <CampoPassword etiqueta="Contraseña temporal" valor={f.password} onCambiar={(v) => setF({ ...f, password: v })} autoComplete="new-password" requisitos={requisitos} ctx={[f.username, f.email, f.nombre]} />
              <div className="eco-gu-temp__btns">
                <BotonIcono icono="wand-sparkles" etiqueta="Generar una segura" onClick={() => void generar()} />
                <BotonIcono icono="copy" etiqueta="Copiar contraseña" onClick={() => f.password && navigator.clipboard?.writeText(f.password).then(() => toast('ok', 'Copiada.'))} />
              </div>
            </div>
          )}
        </fieldset>
      )}
    </Modal>
  );
}
