import { useState } from 'react';
import type { DatosPerfil } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { cambiarPassword } from '../api';
import { fecha } from '../formato';
import type { useAccion } from '../useAccion';
import { CampoPassword, passwordCumple } from './CampoPassword';

/** Tarjeta Contraseña (cambiar_password): actual + nueva con medidor + confirmar. Cierra tus otras sesiones. */
export function TarjetaPassword({ d, accion }: { d: DatosPerfil; accion: ReturnType<typeof useAccion> }) {
  const s = d.seguridad;
  const u = d.usuario;
  const ctx = [u.username, u.email, u.nombre];
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [conf, setConf] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const listo = !!actual && passwordCumple(nueva, d.requisitos, ctx) && nueva === conf;

  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!listo || ocupado) return;
    setOcupado(true);
    const r = await accion(() => cambiarPassword(actual, nueva, conf));
    setOcupado(false);
    if (r) {
      setActual('');
      setNueva('');
      setConf('');
    }
  };

  return (
    <form className="ck-card eco-pf-caja" onSubmit={enviar} noValidate>
      <div className="eco-pf-caja__head">
        <span className="eco-pf-caja__ico" style={{ ['--k' as string]: '#2563eb' }}>
          <Icono n="key-round" />
        </span>
        <div>
          <h3>Contraseña</h3>
          <p className="ck-hint">
            Último cambio: {fecha(s.pwdCambio)}
            {s.pwdVenceDias > 0 ? ` · vence cada ${s.pwdVenceDias} días` : ''}
          </p>
        </div>
      </div>
      <input type="text" name="username" value={u.username} autoComplete="username" hidden readOnly />
      <div className="eco-pf-form">
        <CampoPassword etiqueta="Contraseña actual" valor={actual} onCambiar={setActual} autoComplete="current-password" />
        <CampoPassword etiqueta="Nueva contraseña" valor={nueva} onCambiar={setNueva} autoComplete="new-password" requisitos={d.requisitos} ctx={ctx} />
        <CampoPassword etiqueta="Confirmar nueva contraseña" valor={conf} onCambiar={setConf} autoComplete="new-password" error={conf.length > 0 && conf !== nueva && conf.length >= nueva.length} />
      </div>
      <Boton variante="primary" icono="lock" ocupado={ocupado} disabled={!listo} onClick={() => void enviar()} className="eco-pf-ancho">
        Cambiar contraseña
      </Boton>
      <p className="ck-hint">Al cambiarla se cierran tus sesiones en otros dispositivos. ¿La olvidaste? Cierra sesión y usa «¿Olvidaste tu contraseña?».</p>
    </form>
  );
}
