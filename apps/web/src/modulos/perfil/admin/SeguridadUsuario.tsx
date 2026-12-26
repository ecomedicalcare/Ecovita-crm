import { useEffect, useState } from 'react';
import type { DatosPerfil, SeguridadExtra } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { Apilado, Boton, Seleccion } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { leerSeguridad } from '../api';
import { TarjetaIntentos, TarjetaReglas, TarjetaSesiones } from '../seguridad/TarjetasAcceso';
import type { useAccion } from '../useAccion';
import { Caja, DOS, PIE } from '../piezas';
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
    <Caja icono="monitor-smartphone" color="#0891b2" titulo="Dispositivos a la vez" ayuda="Si se pasa, al entrar se cierra su sesión más antigua. Las que sobren se cierran al guardar.">
      <Seleccion etiqueta="Límite de esta cuenta" valor={v} onCambiar={setV}
        opciones={[{ valor: '', etiqueta: `Por defecto de la organización (${a.limiteDefecto > 0 ? a.limiteDefecto : 'sin límite'})` }, { valor: '0', etiqueta: 'Sin límite' },
          ...Array.from({ length: 10 }, (_, i) => i + 1).map((n) => ({ valor: String(n), etiqueta: `${n} dispositivo${n > 1 ? 's' : ''}` }))]} />
      <div className={PIE}>
        <Boton variante="primary" icono="save" disabled={v === actual} onClick={() => void accion(() => accionUsuario(d.usuario.id, { accion: 'limite', limite: v }))}>
          Guardar límite
        </Boton>
      </div>
    </Caja>
  );
}

export function SeguridadUsuario({ d, accion }: { d: DatosPerfil; accion: Accion }) {
  const base = baseUsuario(d.usuario.id);
  const x = useConsulta<SeguridadExtra>(`${base}/seguridad`, () => leerSeguridad(undefined, base)).datos;
  const s = d.seguridad;
  const estado: [Tono, string, string][] = [
    [s.dosPasos ? 'ok' : s.exigido ? 'peligro' : 'aviso', 'smartphone', s.dosPasos ? `2FA activa · ${s.respaldo} códigos` : s.exigido ? '2FA exigida y sin activar' : '2FA inactiva'],
    [s.requiereCambio ? 'aviso' : 'ok', 'key-round', s.requiereCambio ? 'Debe cambiar su contraseña' : `Contraseña de hace ${s.pwdDias} días`],
    [s.bloqueada ? 'peligro' : s.fallos7d ? 'aviso' : 'ok', s.bloqueada ? 'lock' : 'siren', s.bloqueada ? 'Bloqueada' : `${s.fallos7d} fallos en 7 días`],
  ];
  return (
    <Apilado>
      <div className="flex flex-wrap gap-2" aria-label="Estado de su seguridad">
        {estado.map(([tono, i, t]) => <Insignia key={t} tono={tono} icono={i}>{t}</Insignia>)}
      </div>
      <div className={DOS}>
        <AdministrarCuenta d={d} accion={accion} />
        <Apilado>
          <Limite d={d} accion={accion} />
          {x && <TarjetaSesiones x={x} accion={accion} ajena />}
        </Apilado>
      </div>
      {x && (
        <div className={DOS}>
          <TarjetaIntentos x={x} fallos7d={s.fallos7d} ajena />
          <TarjetaReglas x={x} />
        </div>
      )}
    </Apilado>
  );
}
