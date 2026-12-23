import { useState } from 'react';
import { titulo, type DetallePeriodo, type ReciboFila } from '@ecovita/shared';
import { AccionesCabecera, Apilado, Boton, BotonIcono, Celda, CeldaAcciones, confirmar, Lista, Marca, money, nf, Tabla, toast, Vacio, BarraHerramientas, CeldaTitulo } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Aviso } from '@/components/ecognia/Bloques';
import { aprobarQuincena, calcularEspecial, calcularQuincena, claveQuincena, enviarVolantes, exportarBanco, exportarQuincena, quincena, reabrirQuincena, recalcularLiquidacion } from '../api';
import { ModalSalida, type SalidaDe } from '../ModalSalida';
import { DesgloseLiquidacion } from './DesgloseLiquidacion';
import { itemsLiquidacion } from './accionesLiquidacion';
import { APOYO, TITULO } from '../clases';
import { hacer } from '../novedades/comun';
import { imprimirVolante } from './imprimirVolante';
import { ModalPago } from './ModalPago';
import { confirmarRecalculo } from './confirmarRecalculo';
import { PanelRecibo } from './PanelRecibo';
import { EstadoPeriodoTag } from './Quincenas';
import { BaseRegalia } from './BaseRegalia';
import { imprimirReporte } from './imprimirReporte';
import { ModalBonificacion } from './ModalBonificacion';
import { RepartoBonificacion } from './RepartoBonificacion';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Detalle de una quincena (nom-3 §3.4): cifras, avisos arriba, la tabla por empleado y las acciones que tocan a quien
 * mira (Recalcular, Aprobar, Reabrir, Exportar, Pagar). Cada recibo se abre en el panel lateral, línea por línea.
 * Pago (nom-4, D6): por empleado; se eligen los recibos por pagar (o todos) y la quincena queda pagada con el último.
 * nom-7: la regalía y la bonificación usan este mismo detalle, con su base o su reparto debajo de los recibos.
 * nom-8: la liquidación también, con su desglose, sus documentos y sus plazos.
 */
const FORMA = { transferencia: 'transferencia', cheque: 'cheque', efectivo: 'efectivo' } as const;
const estadoPago = (r: ReciboFila) => (r.pago ? `Pagado el ${dma(r.pago.fecha)} por ${FORMA[r.pago.forma]}${r.pago.referencia ? ` (${r.pago.referencia})` : ''}` : 'Por pagar');
const COLS = 'minmax(13rem, 1.6fr) minmax(8rem, .9fr) minmax(7rem, .8fr) minmax(7rem, .8fr) minmax(7rem, .8fr) minmax(8rem, .9fr)';
// Acciones: ver el recibo; con la quincena aprobada, también imprimir el volante y pagar (3 botones de 40 px y 8 entre ellos)
const colAcciones = (n: number) => `${COLS} ${n >= 3 ? '8.5rem' : '5.5rem'}`;
const dma = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

export function DetalleQuincena({ id, editar, aprobar, volver }: { id: number; editar: boolean; aprobar: boolean; volver: () => void }) {
  const { datos: d, error } = useConsulta(claveQuincena(id), () => quincena(id));
  const [recibo, setRecibo] = useState<number | null>(null);
  const [sel, setSel] = useState<number[]>([]);
  const [pagar, setPagar] = useState<ReciboFila[] | null>(null);
  const [bonif, setBonif] = useState(false);
  const [salida, setSalida] = useState<SalidaDe | null>(null);
  if (error && !d) return <Vacio error icono="circle-x" titulo="No se pudo abrir la quincena" detalle={String(error)} extra={<Boton tamano="sm" icono="arrow-left" onClick={volver}>Volver</Boton>} />;
  if (!d || d.periodo.id !== id) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const p = d.periodo, conPago = p.estado !== 'calculada';
  const pagables = d.permisos.pagar ? d.recibos.filter((r) => !r.pago && !r.suyo) : [];
  const todos = pagables.length > 0 && sel.length === pagables.length;
  const abrirPago = () => setPagar(sel.length ? pagables.filter((r) => sel.includes(r.id)) : pagables);
  const cerrarPago = () => { setPagar(null); setSel([]); };
  return (
    <Lista>
      <BarraHerramientas clase="items-center">
        <BotonIcono icono="arrow-left" etiqueta="Volver a las quincenas" onClick={volver} />
        <h2 className="m-0 min-w-0 flex-1 text-base font-bold max-sm:order-last max-sm:basis-full">{titulo(p.nombre)}</h2>
        <span className="max-sm:ml-auto"><EstadoPeriodoTag e={p.estado} /></span>
        <Acciones d={d} editar={editar} aprobar={aprobar} bonificacion={() => setBonif(true)} pagar={pagables.length ? { n: sel.length, fn: abrirPago } : null}
          liquidacion={itemsLiquidacion(d, editar, setSalida, volver)} />
      </BarraHerramientas>
      <Apilado clase="p-4">
        <dl className="m-0 grid grid-cols-1 gap-4 xs:grid-cols-2 sm:grid-cols-4">
          {[['Bruto', p.bruto], ['Descuentos', p.descuentos], ['Neto a pagar', p.neto], ['Costo de la clínica', p.costo]].map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-2"><dt className={TITULO}>{k}</dt><dd className="m-0 whitespace-nowrap text-base font-bold tabular-nums sm:text-lg">{money(Number(v))}</dd></div>))}
        </dl>
        {d.avisos.length > 0 && (
          // Aviso del kit y no pastilla: el texto largo de varias líneas no queda fuera del fondo (RES-004)
          <div className="flex flex-col gap-2" aria-label="Avisos de la quincena">
            {d.avisos.map((a) => <Aviso key={a.clave} tono={a.bloquea ? 'peligro' : 'aviso'}>{a.texto}</Aviso>)}
          </div>)}
        <p className={APOYO}>
          {p.calculadoPor && `Calculó ${p.calculadoPor} (${p.calculadoEn}). `}{p.aprobadoPor && `Aprobó ${p.aprobadoPor} (${p.aprobadoEn}). `}
          {p.nota && `Nota: ${p.nota.replace(/\.$/, '')}. `}{p.reabiertoPor && `Reabrió ${p.reabiertoPor} (${p.reabiertoEn}): ${p.notaReabrir?.replace(/\.$/, '')}. `}
          {d.motivo && p.estado === 'calculada' && aprobar && <b>{d.motivo}</b>}{d.motivoPagar && <b>{d.motivoPagar}</b>}
        </p>
      </Apilado>
      {/* D5 (nom-9): quien solo ve Nómina recibe los totales, sin los recibos de cada persona */}
      {!d.permisos.exportar ? <p className={APOYO}>Los recibos de cada persona solo los ve quien calcula, aprueba o paga la nómina.</p> : <Tabla etiqueta={`Recibos de la ${p.nombre}`} cols={colAcciones(1 + (conPago ? 1 : 0) + (pagables.length ? 1 : 0))} cabeceras={['Empleado', { texto: 'Bruto', num: true }, { texto: 'TSS', num: true },
        { texto: 'ISR', num: true }, { texto: 'Otros', num: true }, { texto: 'Neto', num: true }]}
        seleccion={pagables.length ? { todos, parcial: !todos && sel.length > 0, alternar: () => setSel(todos ? [] : pagables.map((r) => r.id)) } : undefined}>
        {d.recibos.map((r) => (
          <div key={r.id} role="row" className="ck-fila">
            {pagables.length > 0 && (pagables.includes(r) ? <Marca marcada={sel.includes(r.id)} etiqueta={`Elegir a ${r.nombre}`}
              alternar={() => setSel(sel.includes(r.id) ? sel.filter((x) => x !== r.id) : [...sel, r.id])} /> : <span role="cell" />)}
            <CeldaTitulo><button type="button" className="ck-link text-left font-semibold" onClick={() => setRecibo(r.id)}>{r.nombre}</button>
              <small><span className="ck-code">{r.codigo}</span>{r.dias !== null && ` · ${nf(r.dias)} días`}{r.avisos.length ? ` · ${r.avisos.length} aviso(s)` : ''}</small>
              {conPago && <Insignia tono={r.pago ? 'ok' : 'aviso'} className="self-start whitespace-normal">{estadoPago(r)}</Insignia>}</CeldaTitulo>
            <Celda etiqueta="Bruto" num><span>{money(r.bruto)}</span></Celda>
            <Celda etiqueta="TSS" num><span>{money(r.tss)}</span></Celda>
            <Celda etiqueta="ISR" num><span>{money(r.isr)}</span></Celda>
            <Celda etiqueta="Otros" num><span>{money(r.otros)}</span></Celda>
            <Celda etiqueta="Neto" num><b>{money(r.neto)}</b></Celda>
            <CeldaAcciones><BotonIcono icono="receipt-text" etiqueta={`Ver el recibo de ${r.nombre}`} onClick={() => setRecibo(r.id)} />
              {conPago && <BotonIcono icono="printer" etiqueta={`Imprimir el volante de ${r.nombre}`}
                onClick={() => void imprimirVolante(r.id).catch((x: Error) => toast('error', x.message))} />}
              {pagables.includes(r) && <BotonIcono icono="hand-coins" etiqueta={`Pagar a ${r.nombre}`} onClick={() => setPagar([r])} />}</CeldaAcciones>
          </div>))}
      </Tabla>}
      {d.especial?.regalia && <BaseRegalia anio={d.especial.anio} filas={d.especial.regalia} editar={editar && p.estado === 'calculada'} />}
      {d.especial?.bonificacion && <RepartoBonificacion anio={d.especial.anio} b={d.especial.bonificacion} />}
      {d.liquidacion && <DesgloseLiquidacion l={d.liquidacion} pagada={p.estado === 'pagada'} />}
      <ModalSalida de={salida} onCerrar={() => setSalida(null)} onListo={() => setSalida(null)} />
      <PanelRecibo id={recibo} onCerrar={() => setRecibo(null)} />
      {d.especial?.bonificacion && <ModalBonificacion anio={d.especial.anio} abierto={bonif} onCerrar={() => setBonif(false)} onListo={() => setBonif(false)}
        actual={d.especial.bonificacion.fuente === 'manual' ? { utilidad: d.especial.bonificacion.utilidad, nota: d.especial.bonificacion.nota } : null} />}
      <ModalPago periodo={p.id} recibos={pagar} onCerrar={cerrarPago} />
    </Lista>
  );
}

/** Aprobar pide nota si hay un salario bajo el mínimo (D6) o la 1.ª quincena se simuló (D2); reabrir siempre la pide (D5). */
async function pedirNota(titulo: string, boton: string, obligatoria: boolean, detalle: string) {
  const r = await confirmar({ title: titulo, text: detalle, icon: 'question', confirmButtonText: boton, ...(obligatoria ? {
    input: 'textarea' as const, inputLabel: 'Nota', inputPlaceholder: 'Por qué…',
    inputValidator: (v: string) => (v.trim().length < 10 ? 'Escribe la nota (al menos 10 letras).' : null) } : {}) });
  return r.isConfirmed ? String(r.value ?? '').trim() : null;
}

type Item = { ico: string; txt: string; fn: () => void; danger?: boolean };
function Acciones({ d, editar, aprobar, pagar, bonificacion, liquidacion }: { d: DetallePeriodo; editar: boolean; aprobar: boolean; pagar: { n: number; fn: () => void } | null;
  bonificacion: () => void; liquidacion: Item[] }) {
  const p = d.periodo, especial = p.tipo !== 'quincena', liq = p.tipo === 'liquidacion';
  const exportar = () => void exportarQuincena(p.id, liq ? `liquidacion-${p.id}` : especial ? `${p.tipo}-${p.anio}` : p.quincena).catch((x: Error) => toast('error', x.message));
  const recalcular = async () => {
    if (p.tipo === 'bonificacion') return bonificacion();
    if (!(await confirmarRecalculo(p.nombre))) return;
    void hacer(() => (liq ? recalcularLiquidacion(p.id) : p.tipo === 'regalia' ? calcularEspecial({ tipo: 'regalia', anio: p.anio! }) : calcularQuincena(p.quincena)));
  };
  const aprobarla = async () => {
    const nota = await pedirNota(`¿Aprobar la ${p.nombre}?`, 'Aprobar', d.pideNota,
      d.pideNota ? 'Hay un aviso que pide nota (salario bajo el mínimo o 1.ª quincena simulada): explica por qué se aprueba así.' : liq ? 'Se cobran los préstamos, se registra el asiento y el empleado queda de baja. Después se paga como una quincena.'
        : especial ? 'Se registra el asiento de lo que se debe y queda congelada; después se paga como una quincena.' : 'Se aplican las novedades y se cobran las cuotas. Queda congelada.');
    if (nota !== null) await hacer(() => aprobarQuincena(p.id, nota));
  };
  const reabrir = async () => {
    const nota = await pedirNota(`¿Reabrir la ${p.nombre}?`, 'Reabrir', true, liq ? 'Se cancela su asiento, los préstamos vuelven a pendientes y el empleado vuelve a activo. Solo antes del pago.' : especial ? 'Se cancela su asiento. Solo antes del pago.' : 'Las novedades y las cuotas vuelven a pendientes. Solo antes del pago.');
    if (nota !== null) await hacer(() => reabrirQuincena(p.id, nota));
  };
  const volantes = async () => {
    const r = await confirmar({ title: 'Enviar los volantes por correo', icon: 'question', confirmButtonText: 'Enviar',
      text: 'Cada empleado con correo recibe un enlace personal de un solo uso que vence en 7 días.' });
    if (r.isConfirmed) await hacer(() => enviarVolantes(p.id));
  };
  const banco = () => void exportarBanco(p.id, liq ? `liquidacion-${p.id}` : p.quincena).catch((x: Error) => toast('error', x.message));
  const principal = pagar ? { icono: 'hand-coins', texto: pagar.n ? `Pagar ${pagar.n}` : 'Pagar todo', fn: pagar.fn }
    : d.permisos.aprobar ? { icono: 'check', texto: 'Aprobar', fn: aprobarla }
    : editar && d.permisos.calcular ? { icono: 'calculator', texto: 'Recalcular', fn: recalcular } : null;
  const mas = [
    ...(d.permisos.aprobar && editar && d.permisos.calcular ? [{ ico: 'calculator', txt: 'Recalcular', fn: recalcular }] : []),
    ...(aprobar && d.permisos.reabrir ? [{ ico: 'rotate-ccw', txt: 'Reabrir', danger: true, fn: () => void reabrir() }] : []),
    ...(d.permisos.banco ? [{ ico: 'landmark', txt: 'Archivo para el banco', fn: banco }] : []),
    ...(d.permisos.volantes ? [{ ico: 'mail', txt: 'Enviar los volantes por correo', fn: () => void volantes() }] : []),
    ...liquidacion,
    ...(especial && !liq && d.permisos.exportar ? [{ ico: 'printer', txt: 'Imprimir el reporte', fn: () => void imprimirReporte(p.id).catch((x: Error) => toast('error', x.message)) }] : []),
    ...(d.permisos.exportar ? [{ ico: 'file-spreadsheet', txt: 'Exportar a Excel', fn: exportar }] : []),
  ];
  return (
    <AccionesCabecera celular={[]} mas={mas}>
      {principal && <Boton variante="primary" icono={principal.icono} onClick={() => void principal.fn()}>{principal.texto}</Boton>}
    </AccionesCabecera>
  );
}
