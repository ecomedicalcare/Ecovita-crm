import { BotonIcono, Boton, Campo, CampoNumero, Celda, CeldaAcciones, Fila as FilaTabla, Icono, Interruptor, Seleccion, Tabla } from '@/kit';
import { cn } from '@/lib/utils';
import { Fila, Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';

/** Esquema de recordatorios automáticos (cfgDisparosTabla del CRM): horas antes, etiqueta, canal y estado; máximo 8. */
interface Disparo { clave: string; horas_antes: number; etiqueta: string; canal: string; activo: number }
const CANAL: [string, string, string][] = [['email', 'Correo', 'mail'], ['whatsapp', 'WhatsApp', 'message-circle'], ['sms', 'SMS', 'smartphone']];
/** Paso de la línea de tiempo (cuándo sale cada recordatorio antes de la cita). */
const PASO = 'inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 [&_svg]:size-3.5';
const COLS = '6rem minmax(0, 1fr) 9rem 4rem 3.5rem';
const cuando = (h: number) => (h >= 48 && h % 24 === 0 ? `${h / 24} días antes` : h === 24 ? '1 día antes' : `${h} h antes`);

export function Recordatorios({ s }: { s: Seccion }) {
  const l = (s.b<Disparo[]>('reminder_schedule') ?? []).slice(), poner = (x: Disparo[]) => s.poner('reminder_schedule', x);
  const cambiar = (i: number, c: Partial<Disparo>) => poner(l.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const nueva = () => { const n = Math.max(0, ...l.map((x) => Number(x.clave.replace(/\D/g, '')) || 0)) + 1; poner([...l, { clave: `r_${n}`, horas_antes: 2, etiqueta: 'Último aviso (2 h antes)', canal: 'whatsapp', activo: 1 }]); };
  const orden = [...l].filter((x) => x.activo).sort((a, b) => b.horas_antes - a.horas_antes);
  return (
    <Tarjeta id="cfgNtRec" icono="alarm-clock" tinte="amber" titulo="Esquema de recordatorios" desc="Tantos recordatorios como quieras para una misma cita (p. ej. 24 h antes con la preparación y 2 h antes como último aviso). Cada uno se envía una vez.">
      <SoloConfirmadas s={s} />
      {orden.length > 0 && <div className="my-3 flex min-w-0 flex-wrap items-center gap-1.5 text-xs" aria-label="Línea de tiempo">{orden.map((x) => <span key={x.clave} className={PASO}><Icono n={CANAL.find((c) => c[0] === x.canal)?.[2] ?? 'mail'} /><b>{cuando(x.horas_antes)}</b></span>)}
        <span className={cn(PASO, 'bg-primary text-primary-foreground')}><Icono n="calendar-check" /><b>Cita</b></span></div>}
      <Tabla etiqueta="Recordatorios" cols={COLS} cabeceras={['Horas antes', 'Etiqueta (va en el asunto)', 'Canal', 'Activo']}>
        {l.map((x, i) => <FilaTabla key={x.clave}>
          <Celda etiqueta="Horas antes"><CampoNumero valor={x.horas_antes} min={1} max={720} decimales aria-label="Horas antes" onCambiar={(v) => cambiar(i, { horas_antes: Number(v) })} /></Celda>
          <Celda etiqueta="Etiqueta"><Campo maxLength={100} value={x.etiqueta} aria-label="Etiqueta" onChange={(e) => cambiar(i, { etiqueta: e.target.value })} /></Celda>
          <Celda etiqueta="Canal"><Seleccion valor={x.canal} aria-label="Canal" onCambiar={(v) => cambiar(i, { canal: v })} opciones={CANAL.map(([v, t]) => ({ valor: v, etiqueta: t }))} /></Celda>
          <Celda etiqueta="Activo"><Interruptor checked={!!x.activo} aria-label="Activo" onChange={(e) => cambiar(i, { activo: e.target.checked ? 1 : 0 })} /></Celda>
          <CeldaAcciones><BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar este recordatorio" onClick={() => poner(l.filter((_, j) => j !== i))} /></CeldaAcciones></FilaTabla>)}
      </Tabla>
      {l.length < 8 && <div><Boton variante="soft" tamano="sm" icono="plus" onClick={nueva}>Agregar recordatorio</Boton></div>}
    </Tarjeta>
  );
}
function SoloConfirmadas({ s }: { s: Seccion }) {
  return <Fila titulo="Solo a citas confirmadas" desc="Las pendientes no reciben el recordatorio automático">
    <Interruptor checked={s.b<boolean>('reminder_only_confirmed')} onChange={(e) => s.poner('reminder_only_confirmed', e.target.checked)} aria-label="Solo a citas confirmadas" /></Fila>;
}
