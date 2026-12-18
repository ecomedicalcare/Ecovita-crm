import { useState } from 'react';
import { NOMBRE_OBJECION, type DetalleLiqHonorario, type TotalesLiqHonorario, type LineaLiqHonorario } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Vacio, confirmar, money, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { APOYO } from '../clases';
import { Bloque } from '../ponche/Horarios';
import { ModalLineaLiq, type LineaAbierta } from './ModalLineaLiq';
import { PartesLiq } from './PartesLiq';
import { AccionLiq } from './AccionLiq';
import { ModalAprobarLiq } from './ModalAprobarLiq';
import { ModalPagarLiq } from './ModalPagarLiq';
import { anularLiquidacion, calcularLiquidaciones, enviarLiquidacion, claveLiquidacion, liquidacion, quitarAjusteLiquidacion } from './api';
import { imprimirLiq, imprimirPagoLiq } from './imprimirLiq';

/**
 * El detalle de una liquidación (hon-3a): los totales, las partes congeladas, los ajustes y las objeciones. Una sola
 * acción principal según el estado: Aprobar (otra persona, L5) o Pagar (hon-3b). Ajustes y objeciones solo antes de aprobar (L6, L7).
 */
const COLS_RES = 'minmax(12rem, 2fr) minmax(8rem, 1fr)';
const COLS_LIN = 'minmax(12rem, 2fr) minmax(8rem, 1fr) minmax(8rem, 1fr) 6rem';

async function hacer(f: () => Promise<{ mensaje: string }>) {
  try { toast('ok', (await f()).mensaje); return true; } catch (e) { toast('error', (e as Error).message); return false; }
}

/** Los renglones del resumen; también los usa el portal del médico (hon-4b). */
export function resumenLiq(l: TotalesLiqHonorario & { persona: 'fisica' | 'sociedad' }): [string, number, string?][] {
  return [
    ['Producción del mes', l.produccion],
    ...(l.complemento ? [['Complemento al mínimo', l.complemento, `Mínimo del acuerdo: ${money(l.minimo ?? 0)}`] as [string, number, string]] : []),
    ...(l.ajustes_previos ? [['Ajustes de meses anteriores', l.ajustes_previos] as [string, number]] : []),
    ...(l.manuales ? [['Ajustes manuales', l.manuales] as [string, number]] : []),
    ['Honorario bruto', l.bruto],
    [`Retención de ISR${l.retencion_pct ? ` (${l.retencion_pct} %)` : ''}`, -l.retencion || 0, l.persona === 'sociedad' ? 'A la sociedad no se le retiene' : 'Se confirma el día del pago'],
    ['Neto a pagar', l.neto],
  ];
}

export function DetalleLiq({ id }: { id: number }) {
  const clave = claveLiquidacion(id);
  const { datos: l, error } = useConsulta(clave, () => liquidacion(clave));
  const [linea, setLinea] = useState<LineaAbierta | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [modal, setModal] = useState<'aprobar' | 'pagar' | null>(null);
  if (error && !l) return <Vacio error icono="triangle-alert" titulo="No se pudo abrir la liquidación" detalle={String(error)} />;
  if (!l) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const abierta = ['borrador', 'calculada'].includes(l.estado) && l.gestiona;
  const paso = async (f: () => Promise<{ mensaje: string }>) => { setOcupado(true); await hacer(f); setOcupado(false); };
  const anular = async () => {
    const r = await confirmar({ title: `¿Anular ${l.numero}?`, text: `Sus partes vuelven a la producción y se pueden calcular otra vez.${l.compra_id
      ? ` También se anula su compra${l.ncf_origen === 'clinica' ? ' y el B11 va al 608' : ''}.` : ''}`, icon: 'warning',
      confirmButtonText: 'Anular', input: 'textarea', inputLabel: 'Motivo', inputValidator: (v) => (v.trim().length < 3 ? 'Escribe el motivo.' : null) });
    if (r.isConfirmed) await paso(() => anularLiquidacion(l.id, String(r.value ?? '').trim()));
  };
  // hon-3b2: antes del pago se manda la liquidación para que la revise; después, el comprobante de pago
  const enviar = async () => {
    const doc = l.pagado > 0 ? 'pago' : 'liquidacion';
    if ((await confirmar({ title: `¿Enviar ${doc === 'pago' ? 'el comprobante de pago' : 'la liquidación'} a ${l.medico}?`,
      text: 'Le llega un enlace personal a su correo, de un solo uso, que vence en 7 días.', icon: 'question', confirmButtonText: 'Enviar' })).isConfirmed)
      await paso(() => enviarLiquidacion({ id: l.id, doc }));
  };
  const quitar = async (x: LineaLiqHonorario) => {
    if ((await confirmar({ title: '¿Quitar este ajuste?', text: x.motivo, icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) await paso(() => quitarAjusteLiquidacion(x.id));
  };
  const puedeAnular = l.estado !== 'anulada' && l.estado !== 'pagada';
  return (
    <>
      <Bloque titulo={`${l.numero} · ${l.medico}`} icono="file-check"
        accion={<span className="flex flex-wrap gap-2">
          <BotonIcono icono="printer" etiqueta={`Imprimir la liquidación ${l.numero}`} onClick={() => void imprimirLiq(l.id).catch((e: Error) => toast('error', e.message))} />
          {l.pagado > 0 && <BotonIcono icono="receipt-text" etiqueta={`Imprimir el comprobante de pago de ${l.numero}`} onClick={() => void imprimirPagoLiq(l.id).catch((e: Error) => toast('error', e.message))} />}
          {l.estado !== 'anulada' && (l.pagado > 0 ? l.gestiona || l.paga : l.gestiona) && <BotonIcono icono="mail" etiqueta={`Enviar al médico ${l.pagado > 0 ? 'el comprobante de pago' : 'la liquidación'}`}
            disabled={ocupado} onClick={() => void enviar()} />}
          {abierta && <BotonIcono icono="refresh-cw" etiqueta="Recalcular con la producción de hoy" disabled={ocupado} onClick={() => void paso(() => calcularLiquidaciones(l.mes, l.medico_id))} />}
          {puedeAnular && (l.estado === 'aprobada' ? l.aprueba : l.gestiona) && <BotonIcono icono="ban" etiqueta={`Anular ${l.numero}`} disabled={ocupado} onClick={() => void anular()} />}
        </span>}>
        <Tabla etiqueta={`Resumen de ${l.numero}`} cols={COLS_RES} acciones={false} cabeceras={['Concepto', { texto: 'Monto', num: true }]}>
          {resumenLiq(l).map(([t, n, nota]) => <div key={t} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{t}</b>{nota && <small className="block text-muted-foreground">{nota}</small>}</div>
            <Celda etiqueta="Monto" num><b className="tabular-nums">{money(n)}</b></Celda>
          </div>)}
        </Tabla>
        <div className="flex flex-wrap items-center gap-2 border-t border-border p-4">
          <p className={APOYO}>Calculada: {l.calculo}{l.aprobacion ? ` · Aprobada: ${l.aprobacion}` : ''}{l.anulacion ? ` · Anulada: ${l.anulacion}` : ''}
            {l.ncf ? ` · Comprobante ${l.ncf}${l.ncf_origen === 'clinica' ? ' (B11 de la clínica)' : ''}` : ''}
            {l.compra ? ` · Compra ${l.compra.numero}${l.compra.asiento ? `, asiento ${l.compra.asiento}` : ', sin asiento'} · pagado ${money(l.compra.pagado)}` : ''}</p>
          <AccionLiq l={l} ocupado={ocupado} onAprobar={() => setModal('aprobar')} onPagar={() => setModal('pagar')} />
        </div>
      </Bloque>
      <Bloque titulo="Ajustes y objeciones" icono="message-square-quote"
        accion={abierta && <span className="flex flex-wrap gap-2">
          <Boton tamano="sm" icono="plus" onClick={() => setLinea({ modo: 'ajuste', liquidacion_id: l.id })}>Ajuste</Boton>
          <Boton tamano="sm" icono="message-square-plus" onClick={() => setLinea({ modo: 'objecion', liquidacion_id: l.id })}>Objeción</Boton></span>}>
        {l.lineas.length ? <Tabla etiqueta="Ajustes y objeciones" cols={COLS_LIN} cabeceras={['Motivo', 'Estado', { texto: 'Monto', num: true }]}>
          {l.lineas.map((x) => <div key={x.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{x.tipo === 'ajuste' ? 'Ajuste' : x.por_medico ? 'Objeción del médico' : 'Objeción'}{x.estudio ? ` · ${x.estudio}` : ''}</b>
              <small className="block text-muted-foreground">{x.motivo}{x.resolucion ? ` → ${x.resolucion}` : ''} · {x.por}, {x.creado}</small></div>
            <Celda etiqueta="Estado">{x.estado ? <span className={`ck-tag ${x.estado === 'pendiente' ? 'ck-tag--warn' : 'ck-tag--ok'}`}>{NOMBRE_OBJECION[x.estado]}</span> : '—'}</Celda>
            <Celda etiqueta="Monto" num><span className="tabular-nums">{x.monto == null ? '—' : money(x.monto)}</span></Celda>
            <div className="ck-fila__acts" role="cell">
              {abierta && x.tipo === 'ajuste' && <BotonIcono icono="trash-2" etiqueta="Quitar este ajuste" onClick={() => void quitar(x)} />}
              {abierta && x.estado === 'pendiente' && <BotonIcono icono="check-check" etiqueta="Resolver la objeción" onClick={() => setLinea({ modo: 'resolver', liquidacion_id: l.id, objecion: x })} />}
            </div>
          </div>)}
        </Tabla> : <Vacio icono="check" titulo="Sin ajustes ni objeciones" detalle={abierta ? 'Si el médico objeta algo, anótelo aquí antes de aprobar.' : undefined} />}
      </Bloque>
      <PartesLiq l={l} />
      <ModalLineaLiq abierta={linea} partes={l.partes} onCerrar={() => setLinea(null)} />
      <ModalAprobarLiq l={modal === 'aprobar' ? l : null} onCerrar={() => setModal(null)} />
      <ModalPagarLiq l={modal === 'pagar' ? l : null} onCerrar={() => setModal(null)} />
    </>
  );
}
