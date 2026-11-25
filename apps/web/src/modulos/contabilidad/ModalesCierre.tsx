import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ACCION_PERIODO, type FiscalCtb } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Modal, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import * as ap from './apiPeriodos';

/**
 * Revisar y cerrar un período, el cierre del año (asiento de cierre + cerrar el año) y el historial (fin-8b1). Cada
 * advertencia lleva a donde se arregla; con advertencias solo se cierra marcando «Cerrar de todos modos».
 */
const ICO = { ok: 'circle-check', warn: 'triangle-alert', info: 'info' } as const;

export function ModalCierre({ id, onCerrar }: { id: number; onCerrar: () => void }) {
  const { datos: r } = useConsulta(`/api/contabilidad/periodo_revision?id=${id}`, () => ap.revision(id));
  const [motivo, setMotivo] = useState(''), [forzar, setForzar] = useState(false), [oc, setOc] = useState(false);
  const ir = async () => { setOc(true); try { toast('ok', (await ap.accion({ id, accion: 'cerrar', motivo, forzar })).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={r ? `Cerrar ${r.periodo.nombre}` : 'Revisar el período'} subtitulo="Cerrado, nadie puede registrar ni cambiar asientos con esas fechas" icono="lock" tamano="lg"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="lock" ocupado={oc} disabled={oc || !r || (r.advertencias > 0 && !forzar)} onClick={() => void ir()}>Cerrar período</Boton></>}>
      {!r ? <div className="eco-esqueleto"><i /><i /><i /></div> : <div className="ck-apilado">
        <ul className="ctb-checks">{r.checks.map((c) => <li key={c.clave} className={`is-${c.estado}`}><Icono n={ICO[c.estado]} />
          <span><b>{c.titulo}</b>{c.detalle && <small>{c.detalle}</small>}{c.monto > 0 && c.estado !== 'ok' && <small>{api.dinero(c.monto)}</small>}</span>
          {c.ruta && c.estado !== 'ok' && <Link className="ctb-ir" to={c.ruta} onClick={onCerrar}>Ver <Icono n="arrow-right" /></Link>}</li>)}</ul>
        <label className="ck-field"><span className="ck-lbl">Nota del cierre (opcional)</span><input className="ck-input" maxLength={500} placeholder="Ej.: revisado con el contador" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
        {r.advertencias > 0 && <Interruptor etiqueta={`Cerrar de todos modos (${r.advertencias} advertencia(s) quedan anotadas en el historial)`} checked={forzar} onChange={(e) => setForzar(e.target.checked)} />}
      </div>}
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
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cerrar ventana</Boton><span className="cp-pie">
        {abierto && puede('puede_cerrar_periodos') && !tieneCierre && <Boton variante="ghost" icono="book-check" ocupado={oc === 'gen'} disabled={!!oc || !p?.lineas.length} onClick={() => void hacer('gen', () => ap.aplicarCierre(f.id))}>Generar asiento de cierre</Boton>}
        {abierto && tieneCierre && puede('puede_reabrir_periodos') && <Boton variante="ghost" icono="undo-2" ocupado={oc === 'rev'} disabled={!!oc} onClick={() => void revertir()}>Revertir cierre</Boton>}
        {abierto && puede('puede_cerrar_periodos') && <Boton variante="primary" icono="lock" ocupado={oc === 'cer'} disabled={!!oc}
          onClick={() => void hacer('cer', () => ap.accion({ id: f.id, accion: 'cerrar_fiscal', cerrar_meses: meses, forzar }), true)}>Cerrar el año</Boton>}</span></>}>
      {!p ? <div className="eco-esqueleto"><i /><i /><i /></div> : <div className="ck-apilado">
        <section className="ck-sec ts-pulso">{([['trending-up', 'Ingresos del año', p.ingresos], ['trending-down', 'Costos y gastos', p.costos_gastos], ['sigma', p.resultado >= 0 ? 'Utilidad' : 'Pérdida', p.resultado]] as const).map(([ic, t, v]) => (
          <div key={t} className="ck-card ts-kpi"><span><Icono n={ic} /></span><small>{t}</small><b className={v < 0 ? 'ts-sale' : ''}>{api.dinero(v)}</b></div>))}</section>
        {tieneCierre ? <p className="ck-hint"><Icono n="circle-check" /> El año ya tiene su asiento de cierre{f.cierre?.numero ? ` (${f.cierre.numero})` : ''}: las cuentas de resultado quedaron en cero. Ya puedes cerrar el año.</p>
          : !p.lineas.length ? <p className="ck-hint"><Icono n="info" /> Las cuentas de resultado del año están en cero: no hace falta asiento de cierre.</p>
          : <><p className="ck-hint"><Icono n="info" /> El asiento va con fecha {api.fd(p.fiscal.fecha_fin)} en el diario {p.diario.nombre || <b className="ctb-mal">sin elegir</b>} contra la cuenta {p.cuenta_resultado.nombre || <b className="ctb-mal">sin elegir</b>}
              {(!p.diario.id || !p.cuenta_resultado.id) && <> · <Link to="/configuracion/finanzas?s=contabilidad">Elegir en Ajustes contables</Link></>}.</p>
            <div className="ctb-lineas"><div className="ctb-lineas__cab"><span>Cuenta</span><span>Tipo</span><span>Debe</span><span>Haber</span></div>
              {p.lineas.map((l) => <div key={l.cuenta_id} className="ctb-lineas__fila"><span><b>{l.codigo}</b> {l.nombre}</span><small>{l.tipo}</small><b className="vt-num">{l.debe ? api.dinero(l.debe) : ''}</b><b className="vt-num">{l.haber ? api.dinero(l.haber) : ''}</b></div>)}
              {p.resultado !== 0 && <div className="ctb-lineas__fila"><span><b>Resultado del ejercicio</b></span><small>patrimonio</small><b className="vt-num">{p.resultado < 0 ? api.dinero(-p.resultado) : ''}</b><b className="vt-num">{p.resultado > 0 ? api.dinero(p.resultado) : ''}</b></div>}
            </div></>}
        {abierto && <div className="ck-apilado"><Interruptor etiqueta="Cerrar también los meses que sigan abiertos" checked={meses} onChange={(e) => setMeses(e.target.checked)} />
          <Interruptor etiqueta="Cerrar de todos modos aunque haya advertencias o falte el asiento de cierre" checked={forzar} onChange={(e) => setForzar(e.target.checked)} /></div>}
      </div>}
    </Modal>
  );
}

export function ModalHistorial({ tipo, id, nombre, onCerrar }: { tipo: 'fiscal' | 'contable'; id: number; nombre: string; onCerrar: () => void }) {
  const { datos: h } = useConsulta(`/api/contabilidad/periodo_historial?tipo=${tipo}&id=${id}`, () => ap.historial(tipo, id));
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Historial · ${nombre}`} icono="history" pie={<Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}>
      {!h ? <div className="eco-esqueleto"><i /><i /></div> : !h.length ? <p className="ck-hint">Sin cambios registrados.</p>
        : <ul className="ctb-hist">{h.map((x, i) => { const [t, ic] = ACCION_PERIODO[x.accion] ?? [x.accion, 'circle']; return (
          <li key={i}><Icono n={ic} /><span><b>{t}</b><small>{x.fecha}{x.usuario ? ` · ${x.usuario}` : ''}</small>{x.motivo && <em>«{x.motivo}»</em>}</span></li>); })}</ul>}
    </Modal>
  );
}
