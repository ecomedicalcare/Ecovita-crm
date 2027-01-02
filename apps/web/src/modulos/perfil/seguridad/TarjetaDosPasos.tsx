import { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { DatosPerfil } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Boton } from '@/kit';
import { AYUDA, Caja, PIE } from '../piezas';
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
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [pedir, setPedir] = useState<null | 'codigos' | 'desactivar'>(null);
  const navegar = useNavigate();
  const [params] = useSearchParams();
  // La pidió la entrada o un módulo delicado: al terminar, sigue su camino (solo a una pantalla de Ecognia)
  const alEntrar = params.get('configurar_2fa') === '1', pedida = params.get('volver') ?? '/', volver = /^\/(?![/\\])/.test(pedida) ? pedida : '/';
  const [asistente, setAsistente] = useState(params.has('volver') && !s.dosPasos); // «Activar ahora» abre el asistente de una vez
  const cancelar = useCallback(() => setAsistente(false), []);

  return (
    <Caja datos={{ 'data-seccion': 'pf2fa' }} icono="smartphone" color="#7c3aed" titulo="Verificación en dos pasos"
      ayuda={<>{s.dosPasos ? `Activa · ${s.respaldo} código(s) de respaldo` : 'Inactiva'}{s.exigido ? ' · obligatoria para tu rol' : ''}</>}
      extra={<Insignia tono={s.dosPasos ? 'ok' : 'aviso'}>{s.dosPasos ? 'Activa' : 'Inactiva'}</Insignia>}>

      {codigos ? (
        <Codigos codigos={codigos} usuario={d.usuario.username} onListo={() => setCodigos(null)} />
      ) : asistente ? (
        <Asistente2fa usuario={d.usuario.username} accion={accion} onCancelar={cancelar} onListo={() => { setAsistente(false); recargar(); if (alEntrar) navegar(volver, { replace: true }); }} />
      ) : s.dosPasos ? (
        <>
          <Aviso tono="ok">Tu cuenta pide un código de tu teléfono al entrar.</Aviso>
          <div className={PIE}>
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
          <p className={AYUDA}>Además de tu contraseña, al entrar se te pedirá un código de 6 dígitos de una app en tu teléfono. Es la mejor protección contra contraseñas robadas.</p>
          <Boton variante="primary" icono="shield-plus" className="w-full" onClick={() => setAsistente(true)}>
            Activar verificación en dos pasos
          </Boton>
        </>
      )}

      <PedirPassword
        abierto={pedir === 'codigos'}
        titulo="Generar códigos de respaldo nuevos"
        detalle="Confirma tu contraseña y un código. Se crearán 10 códigos nuevos y los anteriores dejarán de servir."
        boton="Generar 10 códigos"
        conCodigo
        onCerrar={() => setPedir(null)}
        onConfirmar={async (pwd, codigo) => {
          const r = await accion(() => regenerarCodigos(pwd, codigo));
          if (r) {
            setPedir(null);
            setCodigos(r.codigos ?? null);
          }
        }}
      />
      <PedirPassword
        abierto={pedir === 'desactivar'}
        titulo="Desactivar la verificación en dos pasos"
        detalle="Confirma tu contraseña y un código. Tu cuenta volverá a pedir solo la contraseña y se olvidarán tus dispositivos de confianza."
        boton="Desactivar"
        peligro
        conCodigo
        onCerrar={() => setPedir(null)}
        onConfirmar={async (pwd, codigo) => {
          if (await accion(() => desactivar2fa(pwd, codigo))) setPedir(null);
        }}
      />
    </Caja>
  );
}
