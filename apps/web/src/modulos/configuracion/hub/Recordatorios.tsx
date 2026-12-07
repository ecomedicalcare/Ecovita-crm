import { BotonIcono, Boton, Icono, Interruptor } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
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
      <SoloConfirmadas s={s} />
      {orden.length > 0 && <div className="cfg-nt-linea" aria-label="Línea de tiempo">{orden.map((x) => <span key={x.clave}><Icono n={CANAL.find((c) => c[0] === x.canal)?.[2] ?? 'mail'} /><b>{cuando(x.horas_antes)}</b></span>)}<span className="is-cita"><Icono n="calendar-check" /><b>Cita</b></span></div>}
      <div className="ck-filas-cont"><div className="ck-filas is-sinchk cfg-nt-rec" role="table" aria-label="Recordatorios">
        <div className="ck-fila is-cab" role="row"><span role="columnheader">Horas antes</span><span role="columnheader">Etiqueta (va en el asunto)</span><span role="columnheader">Canal</span><span role="columnheader">Activo</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
        {l.map((x, i) => <div key={x.clave} className="ck-fila" role="row">
          <span role="cell"><span className="ck-fila__lbl">Horas antes</span><input className="ck-input" type="number" min={1} max={720} step={0.5} value={x.horas_antes} aria-label="Horas antes" onChange={(e) => cambiar(i, { horas_antes: Number(e.target.value) })} /></span>
          <span role="cell"><span className="ck-fila__lbl">Etiqueta</span><input className="ck-input" maxLength={100} value={x.etiqueta} aria-label="Etiqueta" onChange={(e) => cambiar(i, { etiqueta: e.target.value })} /></span>
          <span role="cell"><span className="ck-fila__lbl">Canal</span><select className="ck-select" value={x.canal} aria-label="Canal" onChange={(e) => cambiar(i, { canal: e.target.value })}>{CANAL.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></span>
          <span role="cell"><span className="ck-fila__lbl">Activo</span><Interruptor checked={!!x.activo} aria-label="Activo" onChange={(e) => cambiar(i, { activo: e.target.checked ? 1 : 0 })} /></span>
          <span role="cell" className="ck-fila__acts"><BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar este recordatorio" onClick={() => poner(l.filter((_, j) => j !== i))} /></span></div>)}
      </div></div>
      {l.length < 8 && <div><Boton variante="soft" tamano="sm" icono="plus" onClick={nueva}>Agregar recordatorio</Boton></div>}
    </Tarjeta>
  );
}
function SoloConfirmadas({ s }: { s: Seccion }) {
  return <Fila titulo="Solo a citas confirmadas" desc="Las pendientes no reciben el recordatorio automático">
    <Interruptor checked={s.b<boolean>('reminder_only_confirmed')} onChange={(e) => s.poner('reminder_only_confirmed', e.target.checked)} aria-label="Solo a citas confirmadas" /></Fila>;
}
