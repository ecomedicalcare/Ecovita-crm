import { useCallback, useState } from 'react';
import type { DatosPerfil } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { desactivar2fa, regenerarCodigos } from '../api';
import { PedirPassword } from '../PedirPassword';
import type { useAccion } from '../useAccion';
import { Asistente2fa } from './Asistente2fa';
import { Codigos } from './Codigos';

/**
 * Tarjeta Verificación en dos pasos: estado (activa, códigos que quedan, obligatoria para el rol), el asistente para
 * activarla, generar códigos nuevos y desactivarla (no si la política la exige). Lo que pide contraseña usa la ventana común.
 */
export function TarjetaDosPasos({ d, accion, recargar }: { d: DatosPerfil; accion: ReturnType<typeof useAccion>; recargar: () => void }) {
  const s = d.seguridad;
  const [asistente, setAsistente] = useState(false);
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [pedir, setPedir] = useState<null | 'codigos' | 'desactivar'>(null);
  const cancelar = useCallback(() => setAsistente(false), []);

  return (
    <section className="ck-card eco-pf-caja" id="pf2fa">
      <div className="eco-pf-caja__head">
        <span className="eco-pf-caja__ico" style={{ ['--k' as string]: '#7c3aed' }}>
          <Icono n="smartphone" />
        </span>
        <div>
          <h3>Verificación en dos pasos</h3>
          <p className="ck-hint">
            {s.dosPasos ? `Activa · ${s.respaldo} código(s) de respaldo` : 'Inactiva'}
            {s.exigido ? ' · obligatoria para tu rol' : ''}
          </p>
        </div>
        <span className={`ck-fact ${s.dosPasos ? 'ck-fact--ok' : 'ck-fact--warn'} eco-pf-estado`}>{s.dosPasos ? 'Activa' : 'Inactiva'}</span>
      </div>

      {codigos ? (
        <Codigos codigos={codigos} usuario={d.usuario.username} onListo={() => setCodigos(null)} />
      ) : asistente ? (
        <Asistente2fa usuario={d.usuario.username} accion={accion} onCancelar={cancelar} onListo={() => { setAsistente(false); recargar(); }} />
      ) : s.dosPasos ? (
        <>
          <p className="eco-pf-aviso is-ok">
            <Icono n="circle-check" /> Tu cuenta pide un código de tu teléfono al entrar.
          </p>
          <div className="eco-pf-pie">
            <Boton icono="refresh-cw" onClick={() => setPedir('codigos')}>Generar códigos nuevos</Boton>
            {!s.exigido && (
              <Boton variante="danger-ghost" icono="lock-open" onClick={() => setPedir('desactivar')}>
                Desactivar
              </Boton>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="ck-hint">Además de tu contraseña, al entrar se te pedirá un código de 6 dígitos de una app en tu teléfono. Es la mejor protección contra contraseñas robadas.</p>
          <Boton variante="primary" icono="shield-plus" className="eco-pf-ancho" onClick={() => setAsistente(true)}>
            Activar verificación en dos pasos
          </Boton>
        </>
      )}

      <PedirPassword
        abierto={pedir === 'codigos'}
        titulo="Generar códigos de respaldo nuevos"
        detalle="Confirma tu contraseña. Se crearán 10 códigos nuevos y los anteriores dejarán de servir."
        boton="Generar 10 códigos"
        onCerrar={() => setPedir(null)}
        onConfirmar={async (pwd) => {
          const r = await accion(() => regenerarCodigos(pwd));
          if (r) {
            setPedir(null);
            setCodigos(r.codigos ?? null);
          }
        }}
      />
      <PedirPassword
        abierto={pedir === 'desactivar'}
        titulo="Desactivar la verificación en dos pasos"
        detalle="Confirma tu contraseña. Tu cuenta volverá a pedir solo la contraseña y se olvidarán tus dispositivos de confianza."
        boton="Desactivar"
        peligro
        onCerrar={() => setPedir(null)}
        onConfirmar={async (pwd) => {
          if (await accion(() => desactivar2fa(pwd))) setPedir(null);
        }}
      />
    </section>
  );
}
