import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, PestanasGoo, Vacio, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_METODOS, cierre, claveCierre, metodosPago, type Cierre, type FiltroCierre, type PeriodoCierre } from '../api';
import { imprimirCierre } from '../imprimir';
import { PAPEL_MM, documentoCierre, guardarOpc, opcGuardadas } from './recibo';
import { dinero, sumar, sumarMes } from '../util';
import { Automatico, Filtros, type Formato } from './Opciones';
import { Elegir, Kpis, Metodos, Serie } from './Resumen';
import { escribirDoc } from '@/lib/ventanaDoc';

/**
 * Recibo de cierre (agenda-cierre.php + agenda-cierre.js) en un modal emergente como el CRM (Carlos, 20-nov-2026: el panel
 * lateral no le daba espacio a la vista previa y hacía scroll horizontal): período (Día, Semana, Mes, Año, Rango)
 * con ‹ Hoy ›, totales que cuentan hacia arriba (y contra el período anterior), barra por método de pago que filtra,
 * bancos, la gráfica por día o por mes que entra al período, filtros y formato (monto por paciente, lista o desglose,
 * nombres, elegir pacientes, ticket o carta), el cierre automático y la vista previa del recibo en vivo. Abajo: copiar
 * el resumen para WhatsApp, abrirlo aparte e imprimir. Solo es un reporte.
 */
const PERIODOS = [{ valor: 'dia', etiqueta: 'Día', icono: 'calendar-clock' }, { valor: 'semana', etiqueta: 'Semana', icono: 'calendar-range' },
  { valor: 'mes', etiqueta: 'Mes', icono: 'calendar' }, { valor: 'anio', etiqueta: 'Año', icono: 'calendar-days' }, { valor: 'rango', etiqueta: 'Rango', icono: 'filter' }];
interface Props { abierto: boolean; op: OpcionesAgenda; onCerrar: () => void; inicio?: { p: PeriodoCierre; f: string; medico?: number } }
const pacTxt = (n: number) => `${n} ${n === 1 ? 'paciente' : 'pacientes'}`;

function moverF(p: PeriodoCierre, f: string, dir: number) {
  if (p === 'dia') return sumar(f, dir);
  if (p === 'semana') return sumar(f, 7 * dir);
  if (p === 'mes') return sumarMes(f, dir);
  if (p === 'anio') return `${Number(f.slice(0, 4)) + dir}${f.slice(4)}`;
  return f;
}

function textoResumen(d: Cierre, montos: boolean) {
  const l = [`*${d.titulo}* · ${d.etiqueta}`];
  if (d.filtros.length) l.push(`Solo: ${d.filtros.join(' · ')}`);
  if (d.n !== d.nTodos) l.push(`Selección manual: ${d.n} de ${d.nTodos} cobros`);
  for (const m of d.metodos) {
    l.push(d.nombres ? `• ${m.nombre} (${m.n}): ${dinero(m.total)}` : `• ${m.nombre}: ${pacTxt(m.pac)}${montos ? ` · ${dinero(m.total)}` : ''}`);
    for (const b of m.bancos) l.push(d.nombres ? `   - ${b.nombre} (${b.n}): ${dinero(b.total)}` : `   - ${b.nombre}: ${pacTxt(b.pac)}${montos ? ` · ${dinero(b.total)}` : ''}`);
  }
  l.push(d.nombres ? `*Total: ${dinero(d.total)}* · ${d.n} ${d.n === 1 ? 'cita' : 'citas'}` : `*${pacTxt(d.pacientes)}* · ${d.n} ${d.n === 1 ? 'cita' : 'citas'}${montos ? ` · *Total: ${dinero(d.total)}*` : ''}`);
  return l.join('\n');
}

export function PanelCierre({ abierto, op, onCerrar, inicio }: Props) {
  const [f, setF] = useState<FiltroCierre>(() => ({ p: 'dia', f: op.hoy, desde: op.hoy, hasta: op.hoy, metodo: 0, medico: 0, nombres: true, excluir: [] }));
  const [fmt, setFmtS] = useState<Formato>(() => ({ ...opcGuardadas(), elegir: false }));
  const setFmt = (c: Partial<Formato>) => setFmtS((a) => { const n = { ...a, ...c }; guardarOpc({ formato: n.formato, montos: n.montos, detalle: n.detalle }); return n; });
  useEffect(() => { if (abierto && inicio) setF((a) => ({ ...a, p: inicio.p, f: inicio.f, desde: inicio.f, hasta: inicio.f, medico: inicio.medico ?? 0, excluir: [] })); }, [abierto, inicio]);
  const poner = (c: Partial<FiltroCierre>) => setF((a) => ({ ...a, excluir: [], ...c }));
  const clave = claveCierre(fmt.elegir ? f : { ...f, excluir: [] });
  const { datos, error, cargando } = useConsulta(clave, () => cierre(clave), { activa: abierto, mantener: true });
  const mp = useConsulta(CLAVE_METODOS, metodosPago, { activa: abierto, frescoMs: 60_000 });
  const opc = { formato: fmt.formato, montos: fmt.montos, detalle: fmt.detalle };
  const doc = useMemo(() => (datos ? documentoCierre(datos, opc) : ''), [datos, fmt]); // eslint-disable-line react-hooks/exhaustive-deps
  // Vista previa al tamaño real del papel (ticket 58/80 mm, media carta o carta), escalada para caber en el panel
  const mmPapel = fmt.formato === 'ticket' ? (datos?.papel.ancho ?? 80) : PAPEL_MM[fmt.formato];
  const caja = useRef<HTMLDivElement>(null);
  const [esc, setEsc] = useState(1);
  useLayoutEffect(() => {
    const el = caja.current; if (!el) return;
    const medir = () => setEsc(Math.min(1, (el.clientWidth - 24) / (mmPapel * 3.7795)));
    medir(); const ro = new ResizeObserver(medir); ro.observe(el); return () => ro.disconnect();
  }, [mmPapel, abierto]);
  const copiar = async () => {
    if (!datos) return;
    try { await navigator.clipboard.writeText(textoResumen(datos, fmt.montos)); toast('ok', 'Resumen copiado: pégalo en WhatsApp.'); } catch { toast('error', 'No se pudo copiar.'); }
  };
  const abrirAparte = () => { const w = window.open('', '_blank'); if (w && datos) { escribirDoc(w, documentoCierre(datos, opc, true)); } };
  const entrar = (k: string) => poner(k.length === 7 ? { p: 'mes', f: `${k}-01` } : { p: 'dia', f: k });

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Recibo de cierre" icono="receipt-text" tamano="xl" acento="#0f766e"
      subtitulo="Cuánto se facturó: pacientes y métodos de pago"
      pie={<>
        <Boton variante="ghost" icono="copy" disabled={!datos} onClick={() => void copiar()}>Copiar resumen</Boton>
        <div className="ck-modal__foot-r"><Boton variante="ghost" icono="external-link" disabled={!datos} onClick={abrirAparte}>Abrir</Boton>
        <Boton variante="primary" icono="printer" disabled={!datos} onClick={() => { if (datos) { imprimirCierre(datos, opc); toast('info', 'Enviando el cierre a la impresora…'); } }}>Imprimir</Boton></div>
      </>}>
      <div className={`ag-cz${cargando ? ' is-cargando' : ''}`}>
        <div className="ag-cz__ctl">
          <PestanasGoo className="ag-cz__per" etiqueta="Período" pestanas={PERIODOS} activa={f.p} onCambiar={(v) => poner({ p: v as PeriodoCierre })} />
          {f.p === 'rango' ? (
            <div className="ag-cz__rango">
              <label className="ck-label">Desde<input type="date" className="ck-input" value={f.desde} max={op.hoy} onChange={(e) => poner({ desde: e.target.value })} /></label>
              <label className="ck-label">Hasta<input type="date" className="ck-input" value={f.hasta} max={op.hoy} onChange={(e) => poner({ hasta: e.target.value })} /></label>
            </div>
          ) : (
            <div className="ag-cz__nav">
              <BotonIcono icono="chevron-left" etiqueta="Período anterior" onClick={() => poner({ f: moverF(f.p, f.f, -1) })} />
              <div className="ag-cz__lbl"><b key={datos?.etiqueta}>{datos?.etiqueta ?? '…'}</b>
                <button type="button" className="ag-cz__hoy" disabled={f.f === op.hoy} onClick={() => poner({ f: op.hoy })}>Hoy</button></div>
              <BotonIcono icono="chevron-right" etiqueta="Período siguiente" onClick={() => poner({ f: moverF(f.p, f.f, 1) })} />
            </div>
          )}
          {error && !datos ? <p className="hc-err" role="alert">{error}</p> : !datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : (<>
            <Kpis d={datos} montos={fmt.montos} />
            {!datos.nTodos ? <Vacio icono="receipt" titulo="Sin cobros en este período" detalle="Aquí sale lo cobrado (o completado) en las fechas elegidas." /> : (<>
              <Metodos d={datos} montos={fmt.montos} metodo={f.metodo} filtrar={(id) => poner({ metodo: id })} />
              <Serie d={datos} entrar={entrar} />
            </>)}
            <Filtros f={f} poner={poner} fmt={fmt} setFmt={setFmt} op={op} tipos={mp.datos?.tipos ?? []} />
            {fmt.elegir && <Elegir d={datos} fuera={f.excluir} poner={(ids) => setF((a) => ({ ...a, excluir: ids }))} />}
            <Automatico auto={datos.auto} />
          </>)}
        </div>
        <div className="ag-cz__prev" ref={caja}>
          <p className="ag-cz__prev-t"><Icono n="eye" /> Vista previa · {fmt.formato === 'carta' ? 'carta (8½ × 11)' : fmt.formato === 'media' ? 'media carta (5½ × 8½)' : `ticket ${datos?.papel.ancho ?? 80} mm`}</p>
          <div className={`ag-cz__papel is-${fmt.formato}`} key={clave + fmt.formato}
            style={{ ['--papel' as string]: `${mmPapel}mm`, ['--esc' as string]: esc, ['--alto' as string]: fmt.formato === 'ticket' ? 'auto' : `${(fmt.formato === 'carta' ? 279.4 : 215.9)}mm` }}>
            {doc ? <iframe title="Vista previa del recibo de cierre" srcDoc={doc} /> : <div className="eco-esqueleto"><i /><i /></div>}
          </div>
        </div>
      </div>
    </Modal>
  );
}
