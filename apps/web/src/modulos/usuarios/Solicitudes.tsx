import { useState } from 'react';
import type { FilaUsuario, ListaUsuarios } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Apilado, Boton, Cargando, Icono, Seleccion, Tarjeta as TarjetaKit, Vacio, confirmar, hace, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { Burbuja } from '@/marco/cuenta/Burbuja';
import * as api from './api';

/**
 * Pestaña Solicitudes (GU.sol): personas que pidieron acceso desde «Solicitar acceso» en el login y ya confirmaron su
 * correo. Aprobar con un rol (recibe la plantilla de ese rol y un correo) o rechazar (se borra; opcionalmente se le avisa).
 */
const ROLES = ['visor', 'editor', 'admin'];

function Tarjeta({ u }: { u: FilaUsuario }) {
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
    <TarjetaKit libre como="article" clase="flex min-w-0 flex-wrap items-start gap-4 p-4">
      <span className="flex-none"><Burbuja nombre={u.nombre || u.username} foto="" punto={false} tamano="size-12 text-base" /></span>
      <div className="grid min-w-0 flex-1 basis-64 gap-1">
        <b className="text-base text-foreground wrap-anywhere">{u.nombre}</b>
        <small className="text-xs text-muted-foreground wrap-anywhere">@{u.username} · {u.email}</small>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-ok-texto [&_svg]:size-3.5"><Icono n="mail-check" /> Correo confirmado · pidió acceso {hace(u.creado)}</span>
        {u.nota && <p className="mt-1 mb-0 flex items-start gap-2 rounded-lg bg-aviso/8 p-2 text-sm text-foreground [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:flex-none"><Icono n="message-square-quote" /> {u.nota}</p>}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Seleccion etiqueta="Rol" className="w-40" valor={rol} onCambiar={setRol} opciones={ROLES.map((k) => ({ valor: k, etiqueta: ROLES_INFO[k]?.[0] ?? k }))} />
        <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void aprobar()}>Aprobar</Boton>
        <Boton variante="danger-ghost" icono="x" disabled={ocupado} onClick={() => void rechazar()}>Rechazar</Boton>
      </div>
    </TarjetaKit>
  );
}

export function Solicitudes({ registroPublico }: { registroPublico: boolean }) {
  const { datos: d, error } = useConsulta<ListaUsuarios>(api.claveLista(api.FILTROS_SOLICITUDES), () => api.listar(api.FILTROS_SOLICITUDES), { cadaMs: 60_000 });
  const lista = (d?.usuarios ?? []).filter((u) => u.verificado);
  const sinConfirmar = (d?.usuarios.length ?? 0) - lista.length;
  return (
    <Apilado>
      <Aviso tono="info">
        Personas que pidieron acceso desde «Solicitar acceso» en el login. Solo aparecen aquí cuando ya confirmaron su correo; su cuenta sigue <b>inactiva</b> hasta que la apruebes.
        {!registroPublico && <> Ahora mismo esa opción está <b>apagada</b> (Configuraciones › Seguridad).</>}
      </Aviso>
      {error && !d ? <Vacio icono="circle-x" titulo="No se pudieron cargar las solicitudes" detalle={error} error />
        : !d ? <Cargando n={2} />
          : !lista.length ? (
            <Vacio icono="inbox" titulo="No hay solicitudes pendientes"
              detalle={sinConfirmar ? `${sinConfirmar} persona(s) aún no confirman su correo.` : 'Cuando alguien pida acceso y confirme su correo, aparecerá aquí.'} />
          ) : (
            <div className="grid gap-4">{lista.map((u) => <Tarjeta key={u.id} u={u} />)}</div>
          )}
    </Apilado>
  );
}
