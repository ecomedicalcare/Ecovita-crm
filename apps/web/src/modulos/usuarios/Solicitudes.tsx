import { useState } from 'react';
import type { FilaUsuario, ListaUsuarios } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { Boton, Icono, Vacio, confirmar, hace, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { Burbuja } from '@/marco/cuenta/Burbuja';
import * as api from './api';

/**
 * Pestaña Solicitudes (GU.sol): personas que pidieron acceso desde «Solicitar acceso» en el login y ya confirmaron su
 * correo. Aprobar con un rol (recibe la plantilla de ese rol y un correo) o rechazar (se borra; opcionalmente se le avisa).
 */
const ROLES = ['visor', 'editor', 'admin'];

function Tarjeta({ u, i }: { u: FilaUsuario; i: number }) {
  const [rol, setRol] = useState('visor');
  const [ocupado, setOcupado] = useState(false);
  const correr = async (d: Parameters<typeof api.solicitud>[1]) => {
    setOcupado(true);
    try {
      const r = await api.solicitud(u.id, d);
      if (r.success) toast('ok', r.mensaje);
      else toast('error', r.error);
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
      invalidar('/api/usuarios');
    }
  };
  const aprobar = async () => {
    const rn = ROLES_INFO[rol]?.[0] ?? rol;
    const r = await confirmar({ title: `¿Aprobar a ${u.nombre}?`, text: `Entrará como «${rn}» con los permisos por defecto de ese rol. Le avisaremos por correo.`, icon: 'question', confirmButtonText: 'Aprobar' });
    if (r.isConfirmed) await correr({ accion: 'aprobar', rol });
  };
  const rechazar = async () => {
    const r = await confirmar({
      title: `¿Rechazar a ${u.nombre}?`, text: 'La solicitud se elimina. Podrá volver a pedir acceso.', icon: 'warning',
      input: 'checkbox', inputValue: 1, inputPlaceholder: 'Avisarle por correo', confirmButtonText: 'Rechazar', confirmButtonColor: '#dc2626',
    });
    if (r.isConfirmed) await correr({ accion: 'rechazar', avisar: !!r.value });
  };
  return (
    <article className="ck-card eco-gu-sol" style={{ ['--i' as string]: i }}>
      <span className="eco-gu-av"><Burbuja nombre={u.nombre || u.username} foto="" punto={false} /></span>
      <div className="eco-gu-sol__t">
        <b>{u.nombre}</b>
        <small>@{u.username} · {u.email}</small>
        <span className="eco-gu-sol__meta"><Icono n="mail-check" /> Correo confirmado · pidió acceso {hace(u.creado)}</span>
        {u.nota && <p className="eco-gu-sol__nota"><Icono n="message-square-quote" /> {u.nota}</p>}
      </div>
      <div className="eco-gu-sol__acts">
        <label className="ck-label" htmlFor={`sol-rol-${u.id}`}>Rol</label>
        <select id={`sol-rol-${u.id}`} className="ck-select" value={rol} onChange={(e) => setRol(e.target.value)}>
          {ROLES.map((k) => <option key={k} value={k}>{ROLES_INFO[k]?.[0]}</option>)}
        </select>
        <Boton variante="primary" tamano="sm" icono="check" ocupado={ocupado} onClick={() => void aprobar()}>Aprobar</Boton>
        <Boton variante="danger-ghost" tamano="sm" icono="x" disabled={ocupado} onClick={() => void rechazar()}>Rechazar</Boton>
      </div>
    </article>
  );
}

export function Solicitudes({ registroPublico }: { registroPublico: boolean }) {
  const { datos: d, error } = useConsulta<ListaUsuarios>(api.claveLista(api.FILTROS_SOLICITUDES), () => api.listar(api.FILTROS_SOLICITUDES), { cadaMs: 60_000 });
  const lista = (d?.usuarios ?? []).filter((u) => u.verificado);
  const sinConfirmar = (d?.usuarios.length ?? 0) - lista.length;
  return (
    <div className="eco-pf-pila">
      <p className="eco-pf-aviso">
        <Icono n="info" />
        <span>
          Personas que pidieron acceso desde «Solicitar acceso» en el login. Solo aparecen aquí cuando ya confirmaron su correo; su cuenta sigue <b>inactiva</b> hasta que la apruebes.
          {!registroPublico && <> Ahora mismo esa opción está <b>apagada</b> (Configuraciones › Seguridad).</>}
        </span>
      </p>
      {error && !d ? <Vacio icono="circle-x" titulo="No se pudieron cargar las solicitudes" detalle={error} error />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : !lista.length ? (
            <Vacio icono="inbox" titulo="No hay solicitudes pendientes"
              detalle={sinConfirmar ? `${sinConfirmar} persona(s) aún no confirman su correo.` : 'Cuando alguien pida acceso y confirme su correo, aparecerá aquí.'} />
          ) : (
            <div className="eco-gu-sols">{lista.map((u, i) => <Tarjeta key={u.id} u={u} i={i} />)}</div>
          )}
    </div>
  );
}
