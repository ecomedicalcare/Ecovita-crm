import { useEffect, useState } from 'react';
import type { DatosPerfil, SeguridadExtra } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { leerSeguridad } from '../api';
import { TarjetaIntentos, TarjetaReglas, TarjetaSesiones } from '../seguridad/TarjetasAcceso';
import type { useAccion } from '../useAccion';
import { AdministrarCuenta } from './AdministrarCuenta';
import { accionUsuario, baseUsuario } from './api';

/**
 * Seguridad del perfil de otra persona: su estado (2FA, contraseña, bloqueo) → «Administrar cuenta» y su límite de
 * dispositivos → sus sesiones (solo verlas) e intentos fallidos → reglas de la organización.
 */
type Accion = ReturnType<typeof useAccion>;

function Limite({ d, accion }: { d: DatosPerfil; accion: Accion }) {
  const a = d.admin;
  const [v, setV] = useState(a?.limiteCuenta === null || a?.limiteCuenta === undefined ? '' : String(a.limiteCuenta));
  useEffect(() => setV(a?.limiteCuenta === null || a?.limiteCuenta === undefined ? '' : String(a.limiteCuenta)), [a?.limiteCuenta]);
  if (!a?.conLimite || d.usuario.rol === 'superadmin') return null;
  const actual = a.limiteCuenta === null ? '' : String(a.limiteCuenta);
  return (
    <section className="ck-card eco-pf-caja">
      <div className="eco-pf-caja__head">
        <span className="eco-pf-caja__ico" style={{ ['--k' as string]: '#0891b2' }}><Icono n="monitor-smartphone" /></span>
        <div>
          <h3>Dispositivos a la vez</h3>
          <p className="ck-hint">Si se pasa, al entrar se cierra su sesión más antigua. Las que sobren se cierran al guardar.</p>
        </div>
      </div>
      <label className="ck-field">
        <span className="ck-label">Límite de esta cuenta</span>
        <select className="ck-input" value={v} onChange={(e) => setV(e.target.value)}>
          <option value="">Por defecto de la organización ({a.limiteDefecto > 0 ? a.limiteDefecto : 'sin límite'})</option>
          <option value="0">Sin límite</option>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={String(n)}>{n} dispositivo{n > 1 ? 's' : ''}</option>
          ))}
        </select>
      </label>
      <div className="eco-pf-pie">
        <Boton variante="primary" icono="save" disabled={v === actual} onClick={() => void accion(() => accionUsuario(d.usuario.id, { accion: 'limite', limite: v }))}>
          Guardar límite
        </Boton>
      </div>
    </section>
  );
}

export function SeguridadUsuario({ d, accion, version }: { d: DatosPerfil; accion: Accion; version: number }) {
  const [x, setX] = useState<SeguridadExtra | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    leerSeguridad(ctrl.signal, baseUsuario(d.usuario.id)).then(setX).catch(() => undefined);
    return () => ctrl.abort();
  }, [d.usuario.id, version]);
  const s = d.seguridad;
  const estado: [string, string, string][] = [
    [s.dosPasos ? 'ck-fact--ok' : s.exigido ? 'ck-fact--danger' : 'ck-fact--warn', 'smartphone', s.dosPasos ? `2FA activa · ${s.respaldo} códigos` : s.exigido ? '2FA exigida y sin activar' : '2FA inactiva'],
    [s.requiereCambio ? 'ck-fact--warn' : 'ck-fact--ok', 'key-round', s.requiereCambio ? 'Debe cambiar su contraseña' : `Contraseña de hace ${s.pwdDias} días`],
    [s.bloqueada ? 'ck-fact--danger' : s.fallos7d ? 'ck-fact--warn' : 'ck-fact--ok', s.bloqueada ? 'lock' : 'siren', s.bloqueada ? 'Bloqueada' : `${s.fallos7d} fallos en 7 días`],
  ];
  return (
    <div className="eco-pf-pila">
      <div className="ck-facts">
        {estado.map(([c, i, t]) => (
          <span key={t} className={`ck-fact ${c}`}><Icono n={i} /> {t}</span>
        ))}
      </div>
      <div className="eco-pf-dos">
        <AdministrarCuenta d={d} accion={accion} />
        <div className="eco-pf-pila">
          <Limite d={d} accion={accion} />
          {x && <TarjetaSesiones x={x} accion={accion} ajena />}
        </div>
      </div>
      {x && (
        <div className="eco-pf-dos">
          <TarjetaIntentos x={x} fallos7d={s.fallos7d} ajena />
          <TarjetaReglas x={x} />
        </div>
      )}
    </div>
  );
}
