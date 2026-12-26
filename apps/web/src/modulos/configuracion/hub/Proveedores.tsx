import { NOMBRE_CANAL, type CanalProv } from '@ecovita/shared';
import { FalloLinea, Icono, Interruptor } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import type { Seccion } from '../secciones/useSeccion';
import * as api from '../api';
import { ProvRanura } from './ProvRanura';
import './hub3.css';
import { AYUDA } from '../clases';

/**
 * Proveedores de un canal (hub-3, pedido de Carlos): hasta 3 (el principal y dos más), el orden en que se usan, el
 * interruptor de cambio automático (cuando uno se queda sin cuota, el siguiente envía solo) y el estado de cada uno.
 * Cuando uno se agota, avisa en la campanita y con un mensaje a quien configura las notificaciones.
 */
const P = (c: CanalProv) => (c === 'whatsapp' ? 'wa' : c);

export function Proveedores({ s, canal }: { s: Seccion; canal: CanalProv }) {
  const { datos: e, error, recargar } = useConsulta(api.claveProveedores(canal), () => api.proveedores(canal), { mantener: true });
  const kOrden = `${P(canal)}_orden`, kResp = `${P(canal)}_respaldo`;
  const orden = String(s.b<string>(kOrden) ?? '1,2,3').split(',').map(Number).filter((n) => n >= 1 && n <= 3);
  const lista = [...new Set([...orden, 1, 2, 3])];
  const mover = (i: number, d: -1 | 1) => { const n = [...lista]; [n[i], n[i + d]] = [n[i + d]!, n[i]!]; s.poner(kOrden, n.join(',')); };
  const auto = s.b<boolean>(kResp) ?? true;
  return (
    <div className="cfg-provs" id={`cfgProv-${canal}`}>
      <div className="cfg-provs__cab">
        <span><Icono n="shuffle" /> <b>Proveedores de {NOMBRE_CANAL[canal]}</b><small>El primero envía; los demás son su respaldo</small></span>
        <label className="cfg-provs__auto"><Interruptor checked={auto} onChange={(x) => s.poner(kResp, x.target.checked)} aria-label="Cambio automático de proveedor" />
          <span><b>Cambio automático</b><small>{auto ? 'Si uno se queda sin cuota, envía el siguiente' : 'Solo el primero; si se agota, no sale'}</small></span></label>
      </div>
      {error && <FalloLinea mensaje="No se pudo leer el estado de los proveedores" onReintentar={recargar} />}
      <ol className="cfg-provs__lista">
        {lista.map((slot, i) => <ProvRanura key={slot} s={s} canal={canal} slot={slot} pos={i} total={lista.length} e={e?.proveedores.find((p) => p.slot === slot)}
          mover={(d) => mover(i, d)} recargar={recargar} />)}
      </ol>
      {s.cambios.some((c) => c.startsWith(P(canal))) && <p className={AYUDA}><Icono n="info" /> Guarda para que el nuevo orden y los proveedores se usen.</p>}
    </div>
  );
}
