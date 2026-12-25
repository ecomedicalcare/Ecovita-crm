import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ACCION_PERIODO, type FiscalCtb } from '@ecovita/shared';
import { Apilado, Boton, Campo, Cargando, Icono, Interruptor, Modal, TarjetasCifra, confirmar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ACCIONES, NOTA, RENGLONES, SUB } from '../tesoreria/clases';
import { CAB_TABLA, IR, RENGLON_TABLA } from './clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import * as ap from './apiPeriodos';

/**
 * Revisar y cerrar un período, el cierre del año (asiento de cierre + cerrar el año) y el historial (fin-8b1). Cada
 * advertencia lleva a donde se arregla; con advertencias solo se cierra marcando «Cerrar de todos modos».
 */
const ICO = { ok: 'circle-check', warn: 'triangle-alert', info: 'info' } as const;
const TONO_CHECK = { ok: 'border-border [&>svg]:text-ok-texto', warn: 'border-aviso/40 bg-aviso/8 [&>svg]:text-aviso-texto', info: 'border-border [&>svg]:text-primary' } as const;
const LINEA = cn(RENGLON_TABLA, 'grid-cols-ctb-est sm:grid-cols-ctb-lineas [&>b]:text-right [&>b]:tabular-nums');
const ROJO = 'text-destructive-texto';

export function ModalCierre({ id, onCerrar }: { id: number; onCerrar: () => void }) {
  const { datos: r } = useConsulta(`/api/contabilidad/periodo_revision?id=${id}`, () => ap.revision(id));
  const [motivo, setMotivo] = useState(''), [forzar, setForzar] = useState(false), [oc, setOc] = useState(false);
  const ir = async () => { setOc(true); try { toast('ok', (await ap.accion({ id, accion: 'cerrar', motivo, forzar })).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={r ? `Cerrar ${r.periodo.nombre}` : 'Revisar el período'} subtitulo="Cerrado, nadie puede registrar ni cambiar asientos con esas fechas" icono="lock" tamano="lg"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="lock" ocupado={oc} disabled={oc || !r || (r.advertencias > 0 && !forzar)} onClick={() => void ir()}>Cerrar período</Boton></>}>
      {!r ? <Cargando /> : <Apilado>
        <ul className={RENGLONES}>{r.checks.map((c) => <li key={c.clave} className={cn('flex min-w-0 items-start gap-2 rounded-lg border px-4 py-2 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none', TONO_CHECK[c.estado])}><Icono n={ICO[c.estado]} />
          <span className="grid min-w-0 flex-1 gap-1 text-sm"><b>{c.titulo}</b>{c.detalle && <small className={SUB}>{c.detalle}</small>}{c.monto > 0 && c.estado !== 'ok' && <small className={SUB}>{api.dinero(c.monto)}</small>}</span>
          {c.ruta && c.estado !== 'ok' && <Link className={IR} to={c.ruta} onClick={onCerrar}>Ver <Icono n="arrow-right" /></Link>}</li>)}</ul>
        <Campo etiqueta="Nota del cierre (opcional)" maxLength={500} placeholder="Ej.: revisado con el contador" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        {r.advertencias > 0 && <Interruptor etiqueta={`Cerrar de todos modos (${r.advertencias} advertencia(s) quedan anotadas en el historial)`} checked={forzar} onChange={(e) => setForzar(e.target.checked)} />}
      </Apilado>}
    </Modal>
  );
}

export function ModalCierreAnual({ f, onCerrar }: { f: FiscalCtb; onCerrar: () => void }) {
  const { puede } = useAuth(), { datos: p } = useConsulta(`/api/contabilidad/cierre_anual?id=${f.id}`, () => ap.cierreAnual(f.id), { mantener: true });
  const [oc, setOc] = useState(''), [meses, setMeses] = useState(true), [forzar, setForzar] = useState(false), abierto = f.estado === 'abierto';
  const hacer = async (k: string, fn: () => Promise<{ mensaje: string }>, cerrar = false) => { setOc(k); try { toast('ok', (await fn()).mensaje); if (cerrar) onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(''); } };
  const revertir = async () => {
    const r = await confirmar({ title: 'Revertir el asiento de cierre', text: 'Se cancela el asiento y los saldos de ingresos y gastos del año vuelven a verse.', input: 'text', inputPlaceholder: 'Motivo',
      inputValidator: (v: string) => (v.trim().length < 5 ? 'Escribe el motivo (mínimo 5 letras).' : undefined), confirmButtonText: 'Revertir' });
    if (r.isConfirmed) await hacer('rev', () => ap.revertirCierre(f.id, String(r.value)));
  };
  const tieneCierre = !!p?.fiscal.cierre_asiento_id;
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Cierre del año · ${f.nombre}`} subtitulo="Ingresos, costos y gastos quedan en cero contra «Resultado del ejercicio»; después se cierra el año" icono="book-check" tamano="lg"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cerrar ventana</Boton><span className={ACCIONES}>
        {abierto && puede('puede_cerrar_periodos') && !tieneCierre && <Boton variante="ghost" icono="book-check" ocupado={oc === 'gen'} disabled={!!oc || !p?.lineas.length} onClick={() => void hacer('gen', () => ap.aplicarCierre(f.id))}>Generar asiento de cierre</Boton>}
        {abierto && tieneCierre && puede('puede_reabrir_periodos') && <Boton variante="ghost" icono="undo-2" ocupado={oc === 'rev'} disabled={!!oc} onClick={() => void revertir()}>Revertir cierre</Boton>}
        {abierto && puede('puede_cerrar_periodos') && <Boton variante="primary" icono="lock" ocupado={oc === 'cer'} disabled={!!oc}
          onClick={() => void hacer('cer', () => ap.accion({ id: f.id, accion: 'cerrar_fiscal', cerrar_meses: meses, forzar }), true)}>Cerrar el año</Boton>}</span></>}>
      {!p ? <Cargando /> : <Apilado>
        <TarjetasCifra etiqueta="El año" cifras={[{ icono: 'trending-up', etiqueta: 'Ingresos del año', valor: api.dinero(p.ingresos) }, { icono: 'trending-down', etiqueta: 'Costos y gastos', valor: api.dinero(p.costos_gastos) },
          { icono: 'sigma', etiqueta: p.resultado >= 0 ? 'Utilidad' : 'Pérdida', valor: api.dinero(p.resultado), alerta: p.resultado < 0 }]} />
        {tieneCierre ? <p className={NOTA}><Icono n="circle-check" /> El año ya tiene su asiento de cierre{f.cierre?.numero ? ` (${f.cierre.numero})` : ''}: las cuentas de resultado quedaron en cero. Ya puedes cerrar el año.</p>
          : !p.lineas.length ? <p className={NOTA}><Icono n="info" /> Las cuentas de resultado del año están en cero: no hace falta asiento de cierre.</p>
          : <><p className={NOTA}><Icono n="info" /><span>El asiento va con fecha {api.fd(p.fiscal.fecha_fin)} en el diario {p.diario.nombre || <b className={ROJO}>sin elegir</b>} contra la cuenta {p.cuenta_resultado.nombre || <b className={ROJO}>sin elegir</b>}
              {(!p.diario.id || !p.cuenta_resultado.id) && <> · <Link className={IR} to="/configuracion/finanzas?s=contabilidad">Elegir en Ajustes contables</Link></>}.</span></p>
            <div className="grid min-w-0" role="table" aria-label="Asiento de cierre"><div className={cn(RENGLON_TABLA, CAB_TABLA, 'max-sm:hidden sm:grid-cols-ctb-lineas [&>:nth-child(n+3)]:text-right')} role="row"><span>Cuenta</span><span>Tipo</span><span>Debe</span><span>Haber</span></div>
              {p.lineas.map((l) => <div key={l.cuenta_id} className={LINEA} role="row"><span className="min-w-0"><b>{l.codigo}</b> {l.nombre}</span><small className={SUB}>{l.tipo}</small><b>{l.debe ? api.dinero(l.debe) : ''}</b><b>{l.haber ? api.dinero(l.haber) : ''}</b></div>)}
              {p.resultado !== 0 && <div className={LINEA} role="row"><span><b>Resultado del ejercicio</b></span><small className={SUB}>patrimonio</small><b>{p.resultado < 0 ? api.dinero(-p.resultado) : ''}</b><b>{p.resultado > 0 ? api.dinero(p.resultado) : ''}</b></div>}
            </div></>}
        {abierto && <Apilado><Interruptor etiqueta="Cerrar también los meses que sigan abiertos" checked={meses} onChange={(e) => setMeses(e.target.checked)} />
          <Interruptor etiqueta="Cerrar de todos modos aunque haya advertencias o falte el asiento de cierre" checked={forzar} onChange={(e) => setForzar(e.target.checked)} /></Apilado>}
      </Apilado>}
    </Modal>
  );
}

export function ModalHistorial({ tipo, id, nombre, onCerrar }: { tipo: 'fiscal' | 'contable'; id: number; nombre: string; onCerrar: () => void }) {
  const { datos: h } = useConsulta(`/api/contabilidad/periodo_historial?tipo=${tipo}&id=${id}`, () => ap.historial(tipo, id));
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Historial · ${nombre}`} icono="history" pie={<Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}>
      {!h ? <Cargando /> : !h.length ? <p className={NOTA}>Sin cambios registrados.</p>
        : <ul className="m-0 grid list-none p-0">{h.map((x, i) => { const [t, ic] = ACCION_PERIODO[x.accion] ?? [x.accion, 'circle']; return (
          <li key={i} className="flex items-start gap-2 border-b border-dashed border-border py-2 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-primary"><Icono n={ic} />
            <span className="grid gap-1"><b>{t}</b><small className={SUB}>{x.fecha}{x.usuario ? ` · ${x.usuario}` : ''}</small>{x.motivo && <em className="text-sm">«{x.motivo}»</em>}</span></li>); })}</ul>}
    </Modal>
  );
}
