import { BotonIcono, Boton, Icono } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';

/** Esquema de recordatorios automáticos (cfgDisparosTabla del CRM): horas antes, etiqueta, canal y estado; máximo 8. */
interface Disparo { clave: string; horas_antes: number; etiqueta: string; canal: string; activo: number }
const CANAL: [string, string, string][] = [['email', 'Correo', 'mail'], ['whatsapp', 'WhatsApp', 'message-circle'], ['sms', 'SMS', 'smartphone']];
const cuando = (h: number) => (h >= 48 && h % 24 === 0 ? `${h / 24} días antes` : h === 24 ? '1 día antes' : `${h} h antes`);

export function Recordatorios({ s }: { s: Seccion }) {
  const l = (s.b<Disparo[]>('reminder_schedule') ?? []).slice(), poner = (x: Disparo[]) => s.poner('reminder_schedule', x);
  const cambiar = (i: number, c: Partial<Disparo>) => poner(l.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const nueva = () => { const n = Math.max(0, ...l.map((x) => Number(x.clave.replace(/\D/g, '')) || 0)) + 1; poner([...l, { clave: `r_${n}`, horas_antes: 2, etiqueta: 'Último aviso (2 h antes)', canal: 'whatsapp', activo: 1 }]); };
  const orden = [...l].filter((x) => x.activo).sort((a, b) => b.horas_antes - a.horas_antes);
  return (
    <Tarjeta id="cfgNtRec" icono="alarm-clock" tinte="amber" titulo="Esquema de recordatorios" desc="Tantos recordatorios como quieras para una misma cita (p. ej. 24 h antes con la preparación y 2 h antes como último aviso). Cada uno se envía una vez.">
      <Fila s={s} />
      {orden.length > 0 && <div className="cfg-nt-linea" aria-label="Línea de tiempo">{orden.map((x) => <span key={x.clave}><Icono n={CANAL.find((c) => c[0] === x.canal)?.[2] ?? 'mail'} /><b>{cuando(x.horas_antes)}</b></span>)}<span className="is-cita"><Icono n="calendar-check" /><b>Cita</b></span></div>}
      <div className="cfg-nt-rec"><table><thead><tr><th>Horas antes</th><th>Etiqueta (va en el asunto)</th><th>Canal</th><th>Activo</th><th>Acciones</th></tr></thead>
        <tbody>{l.map((x, i) => <tr key={x.clave}>
          <td><input className="ck-input" type="number" min={1} max={720} step={0.5} value={x.horas_antes} aria-label="Horas antes" onChange={(e) => cambiar(i, { horas_antes: Number(e.target.value) })} /></td>
          <td><input className="ck-input" maxLength={100} value={x.etiqueta} aria-label="Etiqueta" onChange={(e) => cambiar(i, { etiqueta: e.target.value })} /></td>
          <td><select className="ck-select" value={x.canal} aria-label="Canal" onChange={(e) => cambiar(i, { canal: e.target.value })}>{CANAL.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
          <td><input type="checkbox" checked={!!x.activo} aria-label="Activo" onChange={(e) => cambiar(i, { activo: e.target.checked ? 1 : 0 })} /></td>
          <td><BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar este recordatorio" onClick={() => poner(l.filter((_, j) => j !== i))} /></td></tr>)}</tbody></table></div>
      {l.length < 8 && <div><Boton variante="soft" tamano="sm" icono="plus" onClick={nueva}>Agregar recordatorio</Boton></div>}
    </Tarjeta>
  );
}
function Fila({ s }: { s: Seccion }) {
  return <label className="cfg-px-check"><input type="checkbox" checked={s.b<boolean>('reminder_only_confirmed')} onChange={(e) => s.poner('reminder_only_confirmed', e.target.checked)} />
    <span><b>Solo a citas confirmadas</b><small>Las pendientes no reciben el recordatorio automático</small></span></label>;
}
