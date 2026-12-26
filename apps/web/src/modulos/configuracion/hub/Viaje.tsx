import { MOMENTOS } from '@ecovita/shared';
import { Icono, Interruptor } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import { AYUDA } from '../clases';

/**
 * Viaje del paciente (cfg-nt-viaje del CRM, RONDA 46): cada momento, desde que agenda hasta después de su cita, con su
 * interruptor; «Ver correo» abre su plantilla en el estudio de correos. Los marcados «Nuevo» son las mejoras de Carlos.
 */
export function Viaje({ s, ver }: { s: Seccion; ver: (k: string) => void }) {
  const on = MOMENTOS.filter((m) => s.b<boolean>(m.k)).length;
  return (
    <Tarjeta id="cfgNtViaje" icono="route" tinte="violet" titulo="Viaje del paciente" desc={`Lo que recibe el paciente desde que agenda hasta después de su cita · ${on} de ${MOMENTOS.length} momentos activos`}>
      <ol className="cfg-nt-ruta">{MOMENTOS.map((m, i) => { const a = s.b<boolean>(m.k); return (
        <li key={m.k} className={`cfg-nt-paso${a ? ' is-on' : ''}`} style={{ ['--i' as string]: i }}>
          <span className="cfg-nt-paso__ico"><Icono n={m.ico} /></span>
          <div className="cfg-nt-paso__t"><b>{m.t} {m.nuevo && <span className="ck-tag ck-tag--ok">Nuevo</span>}</b><small>{m.d}</small>
            <button type="button" className="cfg-link" onClick={() => ver(m.k)}>Ver correo <Icono n="arrow-right" /></button></div>
          <Interruptor checked={a} onChange={(e) => s.poner(m.k, e.target.checked)} aria-label={`${a ? 'Apagar' : 'Prender'}: ${m.t}`} />
        </li>); })}</ol>
      <small className={AYUDA}><Icono n="info" /> Los envíos automáticos de Ecognia se encienden el día del corte (30 de diciembre); desde entonces salen todos desde aquí.</small>
    </Tarjeta>
  );
}
