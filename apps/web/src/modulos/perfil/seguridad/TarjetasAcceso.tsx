import { useState } from 'react';
import type { SeguridadExtra } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Boton, BotonIcono, Icono, confirmar } from '@/kit';
import { rutaDeClave } from '@/marco/catalogo';
import { cerrarOtrasSesiones, olvidarDispositivo } from '../api';
import { fecha } from '../formato';
import type { useAccion } from '../useAccion';
import { GestionarSesiones } from './GestionarSesiones';
import { MOTIVOS_FALLO, diaHora, iconoDispositivo, nombreDispositivo } from './dispositivo';

/**
 * Tarjetas de acceso de la pestaña Seguridad (perfil.php): Sesiones abiertas, Dispositivos de confianza, Intentos
 * fallidos y Reglas de la organización. Cerrar o quitar algo pide confirmación.
 */
type Accion = ReturnType<typeof useAccion>;
const Cabeza = ({ ico, color, titulo, sub, n, aviso }: { ico: string; color: string; titulo: string; sub: string; n?: number; aviso?: boolean }) => (
  <div className="eco-pf-caja__head">
    <span className="eco-pf-caja__ico" style={{ ['--k' as string]: color }}>
      <Icono n={ico} />
    </span>
    <div>
      <h3>{titulo}</h3>
      <p className="ck-hint">{sub}</p>
    </div>
    {n !== undefined && <span className={`ck-fact eco-pf-estado${aviso ? ' ck-fact--warn' : ''}`}>{n}</span>}
  </div>
);

/** `ajena`: perfil de otra persona (superadministrador): solo se ven; se cierran todas desde «Administrar cuenta». */
export function TarjetaSesiones({ x, accion, ajena }: { x: SeguridadExtra; accion: Accion; ajena?: boolean }) {
  const [gestionar, setGestionar] = useState(false);
  const lim = x.limite;
  const otras = async () => {
    const r = await confirmar({ title: '¿Cerrar las demás sesiones?', text: 'Se cerrará tu cuenta en todos los otros dispositivos. Esta sesión sigue abierta.', confirmButtonText: 'Cerrar las demás' });
    if (r.isConfirmed) await accion(() => cerrarOtrasSesiones());
  };
  return (
    <section className="ck-card eco-pf-caja">
      <Cabeza ico="monitor-smartphone" color="#0891b2" titulo="Sesiones abiertas" sub={`${ajena ? 'Su' : 'Tu'} cuenta permite ${lim > 0 ? `${lim} dispositivo${lim > 1 ? 's' : ''} a la vez` : 'dispositivos sin límite'}`} n={x.sesiones.length} />
      {x.sesiones.length === 0 ? (
        <p className="ck-hint">No hay sesiones abiertas.</p>
      ) : (
        <ul className="eco-pf-lista">
          {x.sesiones.slice(0, 4).map((s) => (
            <li key={s.id}>
              <span className="eco-pf-lista__ico"><Icono n={iconoDispositivo(s.userAgent)} /></span>
              <span className="eco-pf-lista__txt">
                <b>
                  {s.nombre || nombreDispositivo(s.userAgent)}
                  {s.actual && <em className="eco-pf-ahora">Esta sesión</em>}
                </b>
                <small>{s.ip} · activa {diaHora(s.actividad)}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {!ajena && <div className="eco-pf-pie">
        {x.sesiones.length > 0 && <Boton icono="settings" onClick={() => setGestionar(true)}>Gestionar</Boton>}
        {x.sesiones.length > 1 && <Boton variante="danger-ghost" icono="log-out" onClick={() => void otras()}>Cerrar las demás</Boton>}
      </div>}
      {!ajena && <GestionarSesiones sesiones={x.sesiones} abierto={gestionar} onCerrar={() => setGestionar(false)} accion={accion} />}
    </section>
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
    <section className="ck-card eco-pf-caja">
      <Cabeza ico="fingerprint" color="#0d9488" titulo="Dispositivos de confianza" sub={`No piden el código 2FA durante ${x.confianzaDias} días`} n={x.dispositivos.length} />
      {x.dispositivos.length === 0 ? (
        <p className="ck-hint">{dosPasos ? 'Ninguno. Al verificar el código puedes marcar «Confiar en este dispositivo».' : 'Se usan junto con la verificación en dos pasos.'}</p>
      ) : (
        <>
          <ul className="eco-pf-lista">
            {x.dispositivos.map((d) => (
              <li key={d.id}>
                <span className="eco-pf-lista__ico"><Icono n={iconoDispositivo(d.nombre)} /></span>
                <span className="eco-pf-lista__txt">
                  <b>{nombreDispositivo(d.nombre)}</b>
                  <small>{d.ip} · hasta {fecha(d.hasta)}</small>
                </span>
                <span className="eco-pf-lista__acc">
                  <BotonIcono icono="x" etiqueta="Dejar de confiar en este dispositivo" tono="danger" onClick={() => void olvidar(d.id)} />
                </span>
              </li>
            ))}
          </ul>
          <div className="eco-pf-pie">
            <Boton icono="trash-2" onClick={() => void olvidar()}>Olvidar todos</Boton>
          </div>
        </>
      )}
    </section>
  );
}

export function TarjetaIntentos({ x, fallos7d, ajena }: { x: SeguridadExtra; fallos7d: number; ajena?: boolean }) {
  return (
    <section className="ck-card eco-pf-caja">
      <Cabeza ico="siren" color="#d97706" titulo="Intentos fallidos" sub={x.bloqueadaHasta ? `Bloqueada hasta ${diaHora(x.bloqueadaHasta)}` : 'Últimos 10 intentos'} n={x.intentos.length} aviso={fallos7d > 0} />
      {x.intentos.length === 0 ? (
        <p className="eco-pf-aviso is-ok"><Icono n="circle-check" /> Sin intentos fallidos registrados.</p>
      ) : (
        <>
          <ul className="eco-pf-lista eco-pf-lista--compacta">
            {x.intentos.map((i, k) => (
              <li key={k}>
                <span className="eco-pf-lista__punto" />
                <span className="eco-pf-lista__txt">
                  <b>{MOTIVOS_FALLO[i.motivo] ?? i.motivo}</b>
                  <small>{i.ip} · {diaHora(i.fecha)}</small>
                </span>
              </li>
            ))}
          </ul>
          <p className="ck-hint">{ajena ? 'Si no los reconoce, asígnale una contraseña nueva o envíale un enlace desde «Administrar cuenta».' : '¿No reconoces alguno? Cambia tu contraseña y activa la verificación en dos pasos.'}</p>
        </>
      )}
    </section>
  );
}

export function TarjetaReglas({ x }: { x: SeguridadExtra }) {
  const { usuario } = useAuth();
  return (
    <section className="ck-card eco-pf-caja">
      <Cabeza ico="scale" color="#16a34a" titulo="Reglas de la organización" sub="Definidas por el superadministrador" />
      <ul className="eco-pf-reglas">
        {x.reglas.map((r) => (
          <li key={r}><Icono n="check" /> {r}</li>
        ))}
      </ul>
      {usuario?.rol === 'superadmin' && (
        <a className="ck-btn ck-btn--ghost eco-pf-ancho" href={`${rutaDeClave('configuracion')}?tab=seguridad`}>
          <Icono n="sliders-horizontal" /> Editar en Configuraciones › Seguridad
        </a>
      )}
    </section>
  );
}
