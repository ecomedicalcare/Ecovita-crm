import { useState } from 'react';
import type { SeguridadExtra } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Boton, BotonEnlace, BotonIcono, Icono, confirmar } from '@/kit';
import { cn } from '@/lib/utils';
import { rutaDeClave } from '@/marco/catalogo';
import { ACCIONES_FILA, AYUDA, Caja, FILA_TXT, ICONO_FILA, LISTA, PIE } from '../piezas';
import { cerrarOtrasSesiones, olvidarDispositivo } from '../api';
import { fecha } from '../formato';
import type { useAccion } from '../useAccion';
import { GestionarSesiones } from './GestionarSesiones';
import { MOTIVOS_FALLO, diaHora, iconoDispositivo, nombreDispositivo } from './dispositivo';

/**
 * Tarjetas de acceso de la pestaña Seguridad: Sesiones abiertas, Dispositivos de confianza, Intentos
 * fallidos y Reglas de la organización. Cerrar o quitar algo pide confirmación.
 */
type Accion = ReturnType<typeof useAccion>;
/** Estado de la tarjeta a la derecha: el número, en ámbar si es un aviso. */
const Num = ({ n, aviso, ok }: { n: number; aviso?: boolean; ok?: boolean }) => <Insignia tono={aviso ? 'aviso' : ok ? 'ok' : 'neutro'}>{n}</Insignia>;

/** `ajena`: perfil de otra persona (superadministrador): solo se ven; se cierran todas desde «Administrar cuenta». */
export function TarjetaSesiones({ x, accion, ajena }: { x: SeguridadExtra; accion: Accion; ajena?: boolean }) {
  const [gestionar, setGestionar] = useState(false);
  const lim = x.limite;
  const otras = async () => {
    const r = await confirmar({ title: '¿Cerrar las demás sesiones?', text: 'Se cerrará tu cuenta en todos los otros dispositivos. Esta sesión sigue abierta.', confirmButtonText: 'Cerrar las demás' });
    if (r.isConfirmed) await accion(() => cerrarOtrasSesiones());
  };
  return (
    <Caja icono="monitor-smartphone" color="#0891b2" titulo="Sesiones abiertas" ayuda={`${ajena ? 'Su' : 'Tu'} cuenta permite ${lim > 0 ? `${lim} dispositivo${lim > 1 ? 's' : ''} a la vez` : 'dispositivos sin límite'}`} extra={<Num n={x.sesiones.length} />}>
      {x.sesiones.length === 0 ? (
        <p className={AYUDA}>No hay sesiones abiertas.</p>
      ) : (
        <ul className={LISTA}>
          {x.sesiones.slice(0, 4).map((s) => (
            <li key={s.id}>
              <span className={ICONO_FILA}><Icono n={iconoDispositivo(s.userAgent)} /></span>
              <span className={FILA_TXT}>
                <b className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {s.nombre || nombreDispositivo(s.userAgent)}
                  {s.actual && <Insignia tono="ok" punto>Esta sesión</Insignia>}
                </b>
                <small>{s.ip} · activa {diaHora(s.actividad)}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {!ajena && <div className={PIE}>
        {x.sesiones.length > 0 && <Boton icono="settings" onClick={() => setGestionar(true)}>Gestionar</Boton>}
        {x.sesiones.length > 1 && <Boton variante="danger-ghost" icono="log-out" onClick={() => void otras()}>Cerrar las demás</Boton>}
      </div>}
      {!ajena && <GestionarSesiones sesiones={x.sesiones} abierto={gestionar} onCerrar={() => setGestionar(false)} accion={accion} />}
    </Caja>
  );
}

export function TarjetaDispositivos({ x, dosPasos, accion }: { x: SeguridadExtra; dosPasos: boolean; accion: Accion }) {
  const olvidar = async (id?: number) => {
    const r = await confirmar(
      id === undefined
        ? { title: '¿Olvidar todos los dispositivos?', text: 'Todos volverán a pedir el código de verificación.', confirmButtonText: 'Olvidar todos' }
        : { title: '¿Dejar de confiar en este dispositivo?', text: 'Volverá a pedir el código de verificación.', confirmButtonText: 'Dejar de confiar' },
    );
    if (r.isConfirmed) await accion(() => olvidarDispositivo(id));
  };
  return (
    <Caja icono="fingerprint" color="#0d9488" titulo="Dispositivos de confianza" ayuda={`No piden el código de verificación durante ${x.confianzaDias} días`} extra={<Num n={x.dispositivos.length} />}>
      {x.dispositivos.length === 0 ? (
        <p className={AYUDA}>{dosPasos ? 'Ninguno. Al verificar el código puedes marcar «Confiar en este dispositivo».' : 'Se usan junto con la verificación en dos pasos.'}</p>
      ) : (
        <>
          <ul className={LISTA}>
            {x.dispositivos.map((d) => (
              <li key={d.id}>
                <span className={ICONO_FILA}><Icono n={iconoDispositivo(d.nombre)} /></span>
                <span className={FILA_TXT}>
                  <b>{nombreDispositivo(d.nombre)}</b>
                  <small>{d.ip} · hasta {fecha(d.hasta)}</small>
                </span>
                <span className={ACCIONES_FILA}>
                  <BotonIcono icono="x" etiqueta="Dejar de confiar en este dispositivo" tono="danger" onClick={() => void olvidar(d.id)} />
                </span>
              </li>
            ))}
          </ul>
          <div className={PIE}>
            <Boton icono="trash-2" onClick={() => void olvidar()}>Olvidar todos</Boton>
          </div>
        </>
      )}
    </Caja>
  );
}

export function TarjetaIntentos({ x, fallos7d, ajena }: { x: SeguridadExtra; fallos7d: number; ajena?: boolean }) {
  return (
    <Caja icono="siren" color="#d97706" titulo="Intentos fallidos" ayuda={x.bloqueadaHasta ? `Bloqueada hasta ${diaHora(x.bloqueadaHasta)}` : 'Últimos 10 intentos'} extra={<Num n={x.intentos.length} aviso={fallos7d > 0} />}>
      {x.intentos.length === 0 ? (
        <Aviso tono="ok">Sin intentos fallidos registrados.</Aviso>
      ) : (
        <>
          <ul className={cn(LISTA, '*:py-1.5')}>
            {x.intentos.map((i, k) => (
              <li key={k}>
                <i aria-hidden className="mx-1.5 size-2 flex-none rounded-full bg-aviso" />
                <span className={FILA_TXT}>
                  <b>{MOTIVOS_FALLO[i.motivo] ?? i.motivo}</b>
                  <small>{i.ip} · {diaHora(i.fecha)}</small>
                </span>
              </li>
            ))}
          </ul>
          <p className={AYUDA}>{ajena ? 'Si no los reconoce, asígnale una contraseña nueva o envíale un enlace desde «Administrar cuenta».' : '¿No reconoces alguno? Cambia tu contraseña y activa la verificación en dos pasos.'}</p>
        </>
      )}
    </Caja>
  );
}

export function TarjetaReglas({ x }: { x: SeguridadExtra }) {
  const { usuario } = useAuth();
  return (
    <Caja icono="scale" color="#16a34a" titulo="Reglas de la organización" ayuda="Definidas por el superadministrador">
      <ul className="m-0 grid list-none gap-2 p-0 text-sm text-foreground">
        {x.reglas.map((r) => (
          <li key={r} className="flex items-start gap-2"><Icono n="check" className="mt-0.5 size-4 flex-none text-ok-texto" /> {r}</li>
        ))}
      </ul>
      {usuario?.rol === 'superadmin' && (
        <BotonEnlace className="w-full" icono="sliders-horizontal" href={`${rutaDeClave('configuracion')}?tab=seguridad`}>Editar en Configuraciones › Seguridad</BotonEnlace>
      )}
    </Caja>
  );
}
