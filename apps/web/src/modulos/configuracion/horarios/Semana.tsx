import { useRef } from 'react';
import { DIAS_CFG, type HorarioDiaCfg } from '@ecovita/shared';
import { Boton, Interruptor } from '@/kit';
import { fmtH, hhmm, hora, leerDia, minutosDia, type BorradorHor } from './useBorradorHor';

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
    const carril = (e.currentTarget as HTMLElement).closest('.cfg-hp-carril')!.getBoundingClientRect();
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
      document.body.classList.remove('cfg-hp-arrastrando');
    };
    document.body.classList.add('cfg-hp-arrastrando');
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  };

  const activos = dias.filter((d) => leerDia(d).on && leerDia(d).ok), total = activos.reduce((s, d) => s + minutosDia(d), 0);
  const marcas: number[] = [];
  for (let m = DESDE; m <= HASTA; m += 120) marcas.push(m);
  return (
    <>
      <div className="cfg-hp-bar">
        <span><b>{activos.length}</b> día{activos.length === 1 ? '' : 's'} de atención · <b>{fmtH(total)}</b> por semana</span>
        <Boton variante="ghost" tamano="sm" icono="copy" onClick={b.copiarLunes} title="Pone la apertura, el cierre, la pausa y el máximo de citas del lunes en los demás días activos">Copiar el lunes a los días activos</Boton>
        <Boton variante="ghost" tamano="sm" icono="undo-2" disabled={!b.pila.length} onClick={b.deshacer}>Deshacer</Boton>
      </div>
      <div className="cfg-hp-semana" aria-label="Semana de atención">
        <div className="cfg-hp-esc"><span /><div>{marcas.map((m) => <i key={m} style={{ left: `${pct(m)}%` }}>{(m / 60) % 12 || 12}{m >= 720 ? 'p' : 'a'}</i>)}</div><span>horas · cupos</span></div>
        {DIAS_CFG.map(([n, , nombre]) => {
          const d = dias.find((x) => x.dia === n)!, x = leerDia(d);
          return (
            <div key={n} className={`cfg-hp-dia${x.on ? '' : ' is-off'}`}>
              <button type="button" className="cfg-hp-dia__n" onClick={() => alternar(d)} aria-label={`Abrir o cerrar el ${nombre}`}><i />{nombre}</button>
              <div className="cfg-hp-carril" onClick={() => !x.on && alternar(d)}>
                {x.on && x.ok ? <>
                  <div className="cfg-hp-blq" style={{ left: `${pct(x.a!)}%`, width: `${pct(x.b!) - pct(x.a!)}%` }} title={`${nombre}: ${hora(x.a!)} – ${hora(x.b!)}`} onDoubleClick={() => pausa(d)}>
                    <span className="cfg-hp-asa" onPointerDown={(e) => arrastrar(e, n, 'a')} /><b>{corto(x.a!)} – {corto(x.b!)}</b><span className="cfg-hp-asa" onPointerDown={(e) => arrastrar(e, n, 'b')} />
                  </div>
                  {x.pausa && <div className="cfg-hp-pausa" style={{ left: `${pct(x.pausa[0])}%`, width: `${pct(x.pausa[1]) - pct(x.pausa[0])}%` }} onDoubleClick={() => pausa(d)}
                    onPointerDown={(e) => arrastrar(e, n, 'mover')} title={`Pausa ${hora(x.pausa[0])} – ${hora(x.pausa[1])} · arrastra para moverla, doble clic para quitarla`}>
                    <span className="cfg-hp-asa" onPointerDown={(e) => arrastrar(e, n, 'pa')} /><span className="cfg-hp-asa" onPointerDown={(e) => arrastrar(e, n, 'pb')} /></div>}
                </> : <div className="cfg-hp-cerrado">{x.on ? 'Revisa la apertura y el cierre' : 'Cerrado · toca para abrir'}</div>}
                {n === hoy && mAhora >= DESDE && mAhora <= HASTA && <i className="cfg-hp-linea" style={{ left: `${pct(mAhora)}%` }} />}
              </div>
              <div className="cfg-hp-dia__cap">{x.on && x.ok ? <><b>{fmtH(minutosDia(d))}</b> · {d.max}</> : '—'}</div>
            </div>);
        })}
      </div>
      <div className="cfg-hp-leyenda"><span><i className="is-at" /> Atención</span><span><i className="is-pa" /> Pausa / almuerzo</span><span><i className="is-ah" /> Ahora</span>
        <span className="cfg-hint">Arrastra los bordes de una barra o de la pausa · doble clic en una barra para agregar o quitar la pausa</span></div>
      <details className="cfg-hp-exacto"><summary>Horas exactas, pausas y cupos (editar con números)</summary>
        <div className="ck-lista cfg-hp-tabla"><table className="ck-filas"><thead><tr><th>Activo</th><th>Día</th><th>Apertura</th><th>Cierre</th><th>Pausa desde</th><th>Pausa hasta</th><th>Horas</th><th>Máx. citas/día</th></tr></thead>
          <tbody>{DIAS_CFG.map(([n, , nombre]) => {
            const d = dias.find((x) => x.dia === n)!, x = leerDia(d), t = (k: keyof HorarioDiaCfg, v: string) => b.ponerDia(n, { [k]: v });
            return (
              <tr key={n} className={`${d.activo ? '' : 'is-off'}${x.ok ? '' : ' is-err'}`}>
                <td><Interruptor checked={d.activo} onChange={(e) => b.ponerDia(n, { activo: e.target.checked })} aria-label={`${nombre} activo`} /></td>
                <td><b>{nombre}</b></td>
                <td><input type="time" className="ck-input" value={d.inicio} onChange={(e) => t('inicio', e.target.value)} aria-label={`Apertura del ${nombre}`} /></td>
                <td><input type="time" className="ck-input" value={d.fin} onChange={(e) => t('fin', e.target.value)} aria-label={`Cierre del ${nombre}`} /></td>
                <td><input type="time" className="ck-input" step={900} value={d.pausaInicio} onChange={(e) => t('pausaInicio', e.target.value)} aria-label={`Inicio de la pausa del ${nombre}`} /></td>
                <td><input type="time" className="ck-input" step={900} value={d.pausaFin} onChange={(e) => t('pausaFin', e.target.value)} aria-label={`Fin de la pausa del ${nombre}`} /></td>
                <td>{x.ok ? fmtH(minutosDia({ ...d, activo: true })) : 'Revisa'}</td>
                <td><input type="number" className="ck-input" min={1} max={500} value={d.max} onChange={(e) => b.ponerDia(n, { max: Number(e.target.value) || 1 })} aria-label={`Máximo de citas del ${nombre}`} /></td>
              </tr>);
          })}</tbody></table></div>
      </details>
    </>
  );
}
