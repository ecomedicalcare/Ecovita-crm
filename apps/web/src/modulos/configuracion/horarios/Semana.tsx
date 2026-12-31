import { useRef } from 'react';
import { DIAS_CFG, type HorarioDiaCfg } from '@ecovita/shared';
import { Boton, Campo, Celda, Fila, Interruptor, Lista, Tabla } from '@/kit';
import { cn } from '@/lib/utils';
import { fmtH, hhmm, hora, leerDia, minutosDia, type BorradorHor } from './useBorradorHor';
import { AYUDA } from '../clases';

/**
 * La semana en barras (RONDA 44, configuracion-horarios.js): se arrastran apertura, cierre y la pausa de 15 en 15 min;
 * doble clic en una barra agrega o quita la pausa; tocar un día cerrado lo abre (8–17); la línea marca la hora actual.
 * Debajo, «Horas exactas, pausas y cupos» para editar con números. «Copiar el lunes» y «Deshacer» como el CRM.
 */
const DESDE = 6 * 60, HASTA = 22 * 60, PASO = 15;
const pct = (m: number) => ((Math.min(HASTA, Math.max(DESDE, m)) - DESDE) / (HASTA - DESDE)) * 100;
const corto = (m: number) => hora(m).replace(/ (a|p)\. m\./, '');

export function Semana({ b }: { b: BorradorHor }) {
  const ref = useRef(b);
  ref.current = b;
  const dias = b.dias!;
  const ahora = new Date(), hoy = ((ahora.getDay() + 6) % 7) + 1, mAhora = ahora.getHours() * 60 + ahora.getMinutes();
  const dia = (n: number) => ref.current.dias!.find((x) => x.dia === n)!;

  const alternar = (d: HorarioDiaCfg) => {
    const x = leerDia(d), abrir = !x.on;
    b.ponerDia(d.dia, { activo: abrir, ...(abrir && !x.ok && { inicio: '08:00', fin: '17:00' }) });
  };
  const pausa = (d: HorarioDiaCfg) => {
    const x = leerDia(d);
    if (!x.on || !x.ok) return;
    if (x.pausa) { b.ponerDia(d.dia, { pausaInicio: '', pausaFin: '' }); return; }
    let pa = Math.max(x.a!, Math.min(12 * 60, x.b! - 60)), pb = pa + 60;
    if (pb > x.b! || pa < x.a!) { pa = x.a! + Math.floor((x.b! - x.a!) / 2 / PASO) * PASO; pb = Math.min(x.b!, pa + 30); }
    if (pb > pa) b.ponerDia(d.dia, { pausaInicio: hhmm(pa), pausaFin: hhmm(pb) });
  };
  const arrastrar = (e: React.PointerEvent, n: number, tipo: 'a' | 'b' | 'pa' | 'pb' | 'mover') => {
    const x0 = leerDia(dia(n));
    if (!x0.on || !x0.ok) return;
    e.preventDefault(); e.stopPropagation();
    const carril = (e.currentTarget as HTMLElement).closest('[data-carril]')!.getBoundingClientRect();
    const aM = (cx: number) => Math.max(DESDE, Math.min(HASTA, Math.round((DESDE + ((cx - carril.left) / carril.width) * (HASTA - DESDE)) / PASO) * PASO));
    const inicio = aM(e.clientX);
    let primero = true;
    const mover = (ev: PointerEvent) => {
      const m = aM(ev.clientX), x = leerDia(dia(n)), c: Partial<HorarioDiaCfg> = {};
      if (tipo === 'a') c.inicio = hhmm(Math.min(m, x.pausa ? x.pausa[0] : x.b! - 30));
      if (tipo === 'b') c.fin = hhmm(Math.max(m, x.pausa ? x.pausa[1] : x.a! + 30));
      if (tipo === 'pa' && x.pausa) c.pausaInicio = hhmm(Math.max(x.a!, Math.min(m, x.pausa[1] - PASO)));
      if (tipo === 'pb' && x.pausa) c.pausaFin = hhmm(Math.min(x.b!, Math.max(m, x.pausa[0] + PASO)));
      if (tipo === 'mover' && x0.pausa) {
        const largo = x0.pausa[1] - x0.pausa[0], pa = Math.max(x.a!, Math.min(x.b! - largo, x0.pausa[0] + (m - inicio)));
        c.pausaInicio = hhmm(pa); c.pausaFin = hhmm(pa + largo);
      }
      ref.current.ponerDia(n, c, primero); primero = false;
    };
    const soltar = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
      document.body.style.removeProperty('cursor'); document.body.style.removeProperty('user-select');
    };
    // Mientras se arrastra, toda la página muestra el cursor de cambiar tamaño y no selecciona texto
    document.body.style.cursor = 'ew-resize'; document.body.style.userSelect = 'none';
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  };

  const activos = dias.filter((d) => leerDia(d).on && leerDia(d).ok), total = activos.reduce((s, d) => s + minutosDia(d), 0);
  const marcas: number[] = [];
  for (let m = DESDE; m <= HASTA; m += 120) marcas.push(m);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="mr-auto"><b>{activos.length}</b> día{activos.length === 1 ? '' : 's'} de atención · <b>{fmtH(total)}</b> por semana</span>
        <Boton variante="ghost" tamano="sm" icono="copy" onClick={b.copiarLunes} title="Pone la apertura, el cierre, la pausa y el máximo de citas del lunes en los demás días activos">Copiar el lunes a los días activos</Boton>
        <Boton variante="ghost" tamano="sm" icono="undo-2" disabled={!b.pila.length} onClick={b.deshacer}>Deshacer</Boton>
      </div>
      <div className="flex flex-col gap-1.5 select-none" aria-label="Semana de atención">
        <div className={FILA_DIA}><span /><div className="relative h-4">{marcas.map((m) => <i key={m} className="absolute -translate-x-1/2 text-2xs text-muted-foreground not-italic" style={{ left: `${pct(m)}%` }}>{(m / 60) % 12 || 12}{m >= 720 ? 'p' : 'a'}</i>)}</div><span className="text-right text-2xs text-muted-foreground max-md:hidden">horas · cupos</span></div>
        {DIAS_CFG.map(([n, , nombre]) => {
          const d = dias.find((x) => x.dia === n)!, x = leerDia(d);
          return (
            <div key={n} className={FILA_DIA}>
              <button type="button" className={cn('flex cursor-pointer items-center gap-2 border-0 bg-transparent py-1.5 text-left text-sm font-bold pointer-coarse:min-h-12', x.on ? 'text-foreground' : 'text-muted-foreground')} onClick={() => alternar(d)} aria-label={`Abrir o cerrar el ${nombre}`}>
                <i className={cn('size-2.5 flex-none rounded-full', x.on ? 'bg-ok' : 'bg-border')} />{nombre}</button>
              <div data-carril className={cn('relative h-9 rounded-lg carril-cfg', !x.on && 'cursor-pointer')} onClick={() => !x.on && alternar(d)}>
                {x.on && x.ok ? <>
                  <div className="absolute inset-y-1 flex items-center justify-center rounded-md bg-primary text-xs text-primary-foreground shadow-md" style={{ left: `${pct(x.a!)}%`, width: `${pct(x.b!) - pct(x.a!)}%` }} title={`${nombre}: ${hora(x.a!)} – ${hora(x.b!)}`} onDoubleClick={() => pausa(d)}>
                    <span className={cn(ASA, '-left-1')} onPointerDown={(e) => arrastrar(e, n, 'a')} /><b className="pointer-events-none truncate px-3 max-md:px-2 max-md:text-2xs">{corto(x.a!)} – {corto(x.b!)}</b><span className={cn(ASA, '-right-1')} onPointerDown={(e) => arrastrar(e, n, 'b')} />
                  </div>
                  {x.pausa && <div className="absolute inset-y-2 cursor-grab touch-none rounded-md pausa-cfg ring-2 ring-card" style={{ left: `${pct(x.pausa[0])}%`, width: `${pct(x.pausa[1]) - pct(x.pausa[0])}%` }} onDoubleClick={() => pausa(d)}
                    onPointerDown={(e) => arrastrar(e, n, 'mover')} title={`Pausa ${hora(x.pausa[0])} – ${hora(x.pausa[1])} · arrastra para moverla, doble clic para quitarla`}>
                    <span className={cn(ASA, 'asa-cfg-oscura -left-1')} onPointerDown={(e) => arrastrar(e, n, 'pa')} /><span className={cn(ASA, 'asa-cfg-oscura -right-1')} onPointerDown={(e) => arrastrar(e, n, 'pb')} /></div>}
                </> : <div className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">{x.on ? 'Revisa la apertura y el cierre' : 'Cerrado · toca para abrir'}</div>}
                {n === hoy && mAhora >= DESDE && mAhora <= HASTA && <i className="pointer-events-none absolute -inset-y-1 w-0.5 rounded-xs bg-destructive" style={{ left: `${pct(mAhora)}%` }} />}
              </div>
              <div className="text-right text-xs text-muted-foreground max-md:hidden">{x.on && x.ok ? <><b className="text-foreground">{fmtH(minutosDia(d))}</b> · {d.max}</> : '—'}</div>
            </div>);
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground [&_i]:mr-1 [&_i]:inline-block [&_i]:h-2 [&_i]:rounded-xs">
        <span><i className="w-3 bg-primary" /> Atención</span><span><i className="w-3 bg-feriado-medio" /> Pausa / almuerzo</span><span><i className="w-0.5 bg-destructive" /> Ahora</span>
        <span className={AYUDA}>Arrastra los bordes de una barra o de la pausa · doble clic en una barra para agregar o quitar la pausa</span></div>
      <details className="[&>summary]:cursor-pointer [&>summary]:py-2 [&>summary]:text-sm [&>summary]:font-bold"><summary>Horas exactas, pausas y cupos (editar con números)</summary>
        <Lista plana clase="mt-2" etiqueta="Horas exactas por día">
          <Tabla etiqueta="Horas exactas por día" acciones={false} cols="4.5rem minmax(6rem, 1fr) repeat(4, minmax(7rem, 1fr)) 5rem minmax(6rem, 1fr)"
            cabeceras={['Activo', 'Día', 'Apertura', 'Cierre', 'Pausa desde', 'Pausa hasta', 'Horas', 'Máx. citas/día']}>
            {DIAS_CFG.map(([n, , nombre]) => {
              const d = dias.find((x) => x.dia === n)!, x = leerDia(d), t = (k: keyof HorarioDiaCfg, v: string) => b.ponerDia(n, { [k]: v });
              const hora_ = (k: 'inicio' | 'fin' | 'pausaInicio' | 'pausaFin', et: string, paso?: number) => (
                <Celda etiqueta={et}><Campo type="time" step={paso} claseEntrada={cn(!d.activo && 'opacity-60')} value={d[k]} onChange={(e) => t(k, e.target.value)} aria-label={`${et} del ${nombre}`} /></Celda>);
              return (
                <Fila key={n}>
                  <Celda etiqueta="Activo"><Interruptor checked={d.activo} onChange={(e) => b.ponerDia(n, { activo: e.target.checked })} aria-label={`${nombre} activo`} /></Celda>
                  <Celda etiqueta="Día"><b className={cn(!d.activo && 'opacity-60')}>{nombre}</b></Celda>
                  {hora_('inicio', 'Apertura')}{hora_('fin', 'Cierre')}{hora_('pausaInicio', 'Inicio de la pausa', 900)}{hora_('pausaFin', 'Fin de la pausa', 900)}
                  <Celda etiqueta="Horas" num><span className={cn(!x.ok && 'font-bold text-destructive-texto')}>{x.ok ? fmtH(minutosDia({ ...d, activo: true })) : 'Revisa'}</span></Celda>
                  <Celda etiqueta="Máx. citas/día" num><Campo type="number" min={1} max={500} value={d.max} onChange={(e) => b.ponerDia(n, { max: Number(e.target.value) || 1 })} aria-label={`Máximo de citas del ${nombre}`} /></Celda>
                </Fila>);
            })}
          </Tabla>
        </Lista>
      </details>
    </>
  );
}

/** Fila de un día: nombre, carril y horas · cupos (la última columna se esconde en el celular). */
const FILA_DIA = 'grid grid-cols-cfg-dia items-center gap-2.5 max-md:grid-cols-cfg-dia-movil';
/** Asa invisible para arrastrar un borde de la barra o de la pausa (12 px de ancho, la raya en el centro). */
const ASA = 'absolute inset-y-0 w-3 cursor-ew-resize touch-none asa-cfg';
