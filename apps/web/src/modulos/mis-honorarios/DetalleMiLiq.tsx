import { useState } from 'react';
import { NOMBRE_OBJECION, nombreMesLiq, type ParteMia } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Vacio, confirmar, money, toast, Reintentar } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { APOYO } from '../nomina/clases';
import { Bloque } from '../nomina/ponche/Horarios';
import { resumenLiq } from '../nomina/honorarios/DetalleLiq';
import { fechaCorta } from '../nomina/honorarios/ReglasTabla';
import { claveLiquidacion, conforme, liquidacion } from './api';
import { imprimirMiLiq, imprimirMiPago } from './imprimir';
import { ModalObjetar, type Objetando } from './ModalObjetar';

/**
 * Una liquidación del médico (hon-4b, P8): el resumen, cada estudio con las iniciales del paciente y sus objeciones. Antes
 * de que se apruebe puede objetar un estudio o toda la liquidación; «Estoy conforme» es la única acción principal.
 */
const COLS_RES = 'minmax(12rem, 2fr) minmax(8rem, 1fr)';
const COLS = 'minmax(6rem, .7fr) minmax(12rem, 1.8fr) minmax(8rem, 1fr) minmax(7rem, .8fr) minmax(7rem, .8fr) 6rem';
const COLS_LIN = 'minmax(12rem, 2fr) minmax(8rem, 1fr) minmax(8rem, 1fr)';
const fallo = (e: Error) => toast('error', e.message);

export function DetalleMiLiq({ id }: { id: number }) {
  const clave = claveLiquidacion(id);
  const { datos: l, error, recargar } = useConsulta(clave, () => liquidacion(clave));
  const [objetando, setObjetando] = useState<Objetando | null>(null);
  const [ocupado, setOcupado] = useState(false);
  if (error && !l) return <Vacio error icono="triangle-alert" titulo="No se pudo abrir la liquidación" detalle={String(error)} extra={<Reintentar fn={recargar} />} />;
  if (!l) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const objetar = (p: ParteMia | null) => setObjetando({ liquidacion_id: l.id, parte: p });
  const marcar = async () => {
    if (!(await confirmar({ title: `¿Está conforme con ${l.numero}?`, text: `Neto de ${money(l.neto)}. La administración verá que usted la revisó.`,
      icon: 'question', confirmButtonText: 'Estoy conforme' })).isConfirmed) return;
    setOcupado(true);
    try { toast('ok', (await conforme(l.id)).mensaje); } catch (e) { fallo(e as Error); } finally { setOcupado(false); }
  };
  return (
    <>
      <Bloque titulo={`${l.numero} · ${nombreMesLiq(l.mes)}`} icono="file-check"
        accion={<span className="flex flex-wrap gap-2">
          <BotonIcono icono="printer" etiqueta={`Imprimir la liquidación ${l.numero}`} onClick={() => void imprimirMiLiq(l.id).catch(fallo)} />
          {l.con_pago && <BotonIcono icono="receipt-text" etiqueta={`Imprimir el comprobante de pago de ${l.numero}`} onClick={() => void imprimirMiPago(l.id).catch(fallo)} />}
        </span>}>
        <Tabla etiqueta={`Resumen de ${l.numero}`} cols={COLS_RES} acciones={false} cabeceras={['Concepto', { texto: 'Monto', num: true }]}>
          {resumenLiq(l).map(([t, n, nota]) => <div key={t} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{t}</b>{nota && <small className="block text-muted-foreground">{nota}</small>}</div>
            <Celda etiqueta="Monto" num><b className="tabular-nums">{money(n)}</b></Celda>
          </div>)}
        </Tabla>
        <div className="flex flex-wrap items-center gap-2 border-t border-border p-4">
          <p className={APOYO}>{l.conforme_en ? `La marcó conforme el ${l.conforme_en}.` : l.no_conforme ?? 'Revísela y, si todo cuadra, márquela conforme. No hace falta para que se apruebe.'}
            {l.ncf ? ` · Comprobante ${l.ncf}` : ''}</p>
          {!l.no_conforme && <Boton className="sm:ml-auto" variante="primary" icono="check-check" ocupado={ocupado} onClick={() => void marcar()}>Estoy conforme</Boton>}
        </div>
      </Bloque>
      <Bloque titulo={`Estudios · ${l.partes.length}`} icono="list"
        accion={!l.no_objetar && <Boton tamano="sm" icono="message-square-plus" onClick={() => objetar(null)}>Objetar</Boton>}>
        {l.partes.length ? <Tabla etiqueta={`Estudios de ${l.numero}`} cols={COLS} acciones={!l.no_objetar}
          cabeceras={['Fecha', 'Estudio', 'Pagó', { texto: 'Base', num: true }, { texto: 'Honorario', num: true }]}>
          {l.partes.map((p) => <div key={p.id} role="row" className="ck-fila">
            <Celda etiqueta="Fecha"><span className="tabular-nums">{fechaCorta(p.fecha)}</span></Celda>
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{p.servicio}</b>
              <small className="block text-muted-foreground">{[p.paciente !== '—' && `Paciente ${p.paciente}`, p.ajuste ? 'Ajuste de un mes anterior' : p.base < 0 && 'Anulación', p.motivo].filter(Boolean).join(' · ')}</small></div>
            <Celda etiqueta="Pagó">{p.origen === 'ars' ? p.ars ?? 'ARS' : 'Paciente'}</Celda>
            <Celda etiqueta="Base" num><span className="tabular-nums">{money(p.base)}</span></Celda>
            <Celda etiqueta="Honorario" num><b className="tabular-nums">{money(p.honorario)}</b></Celda>
            {!l.no_objetar && <div className="ck-fila__acts" role="cell"><BotonIcono icono="flag" etiqueta={`Objetar ${p.servicio} del ${fechaCorta(p.fecha)}`}
              onClick={() => objetar(p)} /></div>}
          </div>)}
        </Tabla> : <Vacio icono="list" titulo="Sin estudios" detalle="Solo lleva el mínimo o los ajustes." />}
      </Bloque>
      {l.lineas.length > 0 && <Bloque titulo="Ajustes y objeciones" icono="message-square-quote">
        <Tabla etiqueta="Ajustes y objeciones" cols={COLS_LIN} acciones={false} cabeceras={['Motivo', 'Estado', { texto: 'Monto', num: true }]}>
          {l.lineas.map((x) => <div key={x.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{x.tipo === 'ajuste' ? 'Ajuste' : x.por_medico ? 'Su objeción' : 'Objeción'}{x.estudio ? ` · ${x.estudio}` : ''}</b>
              <small className="block text-muted-foreground">{x.motivo}{x.resolucion ? ` → ${x.resolucion}` : ''} · {x.por}, {x.creado}</small></div>
            <Celda etiqueta="Estado">{x.estado ? <span className={`ck-tag ${x.estado === 'pendiente' ? 'ck-tag--warn' : 'ck-tag--ok'}`}>{NOMBRE_OBJECION[x.estado]}</span> : '—'}</Celda>
            <Celda etiqueta="Monto" num><span className="tabular-nums">{x.monto == null ? '—' : money(x.monto)}</span></Celda>
          </div>)}
        </Tabla>
      </Bloque>}
      <ModalObjetar abierto={objetando} onCerrar={() => setObjetando(null)} />
    </>
  );
}
