import { rutaValidar } from '@ecovita/shared';
import { useEffect, useState } from 'react';
import { SelloApostilla } from '../../certificados/SelloApostilla';
import { Link } from 'react-router-dom';
import type { DatosFicha } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import {  } from '@/lib/archivos';
import { enCrm, rutaHistoria } from '../api';
import { pdf as pdfHc } from '../../historia/api';
import { Act, Badge, Btn, Cabecera, Item, VacioPv, diasA, fechaLocal, fechaPv, rd } from './piezas';
import { copiarTexto } from '@/lib/portapapeles';
import { ChipCobro } from '../../ventas/ChipCobro';
import '@/kit/estilos/modulos/pacientes-ficha.css';

/** Pestañas Historia clínica, Certificados y Facturación (pac_render_tab_hc, _certs, _factura). */
type P = { d: DatosFicha; id: number };
const TIPOS: Record<string, [string, string]> = {
  escolar: ['backpack', 'Escolar'], laboral: ['briefcase', 'Laboral'], viaje: ['plane', 'Viaje'], aptitud_fisica: ['activity', 'Aptitud física'],
  buena_salud: ['heart-pulse', 'Buena salud'], reposo: ['bed', 'Reposo'],
};
/** La barra se llena al mostrarse (pv-bar con data-pct del CRM). */
function Barra({ pct }: { pct: number }) {
  const [w, setW] = useState(0);
  useEffect(() => { const t = window.setTimeout(() => setW(pct), 60); return () => window.clearTimeout(t); }, [pct]);
  return <div className="pv-bar"><i style={{ width: `${w}%` }} /></div>;
}

export function Hc({ d, id, crear }: P & { crear: boolean }) {
  const p = d.paciente;
  if (!p.hc) {
    const cta = crear ? <Link className="pv-btn pv-btn--primary" to={rutaHistoria(id, true)}><Icono n="clipboard-list" /> Crear historia clínica</Link> : undefined;
    return <><Cabecera ico="clipboard-list" titulo="Historia clínica" /><VacioPv ico="clipboard-list" txt="Este paciente no tiene historia clínica creada." cta={cta} /></>;
  }
  const c = d.ultimaConsulta;
  return (
    <>
      <Cabecera ico="clipboard-list" titulo="Historia clínica" sub={`Expediente ${p.hc.expediente ?? ''}`}
        cta={<><Link className="pv-btn pv-btn--primary" to={rutaHistoria(id)}><Icono n="clipboard-list" /> Ver completa</Link><button type="button" className="pv-btn" onClick={() => void pdfHc(id).catch((e: Error) => toast('error', e.message))}><Icono n="file-down" /> Exportar PDF</button></>} />
      <div className="pv-grid pv-grid--2">
        <article className="pv-card">
          <div className="pv-card__h"><Icono n="hash" /> Expediente</div>
          <div className="pv-big">{p.hc.expediente ?? '—'}</div>
          <div className="pv-card__s">Actualizado: {fechaPv(p.hc.actualizada)}</div>
          {c && (
            <>
              <div className="pv-sep" />
              <div className="pv-card__h pv-card__h--sm">Última consulta</div>
              <div className="pv-card__s"><strong>{fechaPv(c.fecha)}</strong> — {c.motivo ?? ''}</div>
              {c.dx && <span className="pv-chip pv-chip--info">Dx {c.dx}</span>}
            </>
          )}
        </article>
        <article className="pv-card">
          <div className="pv-card__h"><Icono n="siren" /> Alergias</div>
          {d.alergias.length ? (
            <div className="pv-chips">{d.alergias.map((a) => <span key={a.agente} className={`pv-chip pv-chip--${['severa', 'anafilaxia'].includes(a.severidad) ? 'danger' : 'warn'}`}>{a.agente}{a.severidad && ` · ${a.severidad}`}</span>)}</div>
          ) : <div className="pv-card__s">Sin alergias registradas.</div>}
        </article>
        {!!d.tratamientos.length && (
          <article className="pv-card pv-card--wide">
            <div className="pv-card__h"><Icono n="pill" /> Tratamientos activos</div>
            <div className="pv-treats">{d.tratamientos.map((t, k) => <div key={k} className="pv-treat"><span><Icono n="pill" /></span><div><b>{t.medicamento}</b><small>{t.dosis} · {t.frecuencia}</small></div></div>)}</div>
          </article>
        )}
      </div>
    </>
  );
}

export function Certificados({ d, id, crear, editar }: P & { crear: boolean; editar: boolean }) {
  const cta = crear ? <Btn to={`/certificados?nuevo=1&pid=${id}`} ico="plus" txt="Nuevo certificado" v="primary" /> : undefined;
  const copiar = async (t: string) => {
    try { await copiarTexto(t); toast('ok', 'Enlace copiado al portapapeles'); } catch { toast('error', 'No se pudo copiar el enlace.'); }
  };
  if (!d.certs.length) return <><Cabecera ico="scroll-text" titulo="Certificados médicos" cta={cta} /><VacioPv ico="scroll-text" txt="Sin certificados médicos emitidos." cta={cta} /></>;
  return (
    <>
      <Cabecera ico="scroll-text" titulo="Certificados médicos" cta={cta} />
      <div className="pv-certs">
        {d.certs.map((c, i) => {
          const [ico, lbl] = TIPOS[c.tipo] ?? ['file-text', c.tipo.replace(/_/g, ' ')];
          const activo = c.estado === 'activo';
          const dias = diasA(c.vence);
          let pct = 100;
          if (c.vence && c.emision) {
            const tot = fechaLocal(c.vence).getTime() - fechaLocal(c.emision).getTime();
            pct = tot > 0 ? Math.max(0, Math.min(100, Math.round(((fechaLocal(c.vence).getTime() - Date.now()) / tot) * 100))) : 0;
          }
          const tono = !activo || (dias !== null && dias < 0) ? 'danger' : dias !== null && dias < 15 ? 'warn' : 'ok';
          return (
            <article key={c.id} className={`pv-cert pv-cert--${tono}`} style={{ ['--i' as string]: i }}>
              <div className="pv-cert__h"><span className="pv-cert__ico"><Icono n={ico} /></span><div><b>{c.numero}</b><small>{lbl}</small></div><Badge estado={activo ? 'activo' : 'anulado'} texto={activo ? 'Activo' : 'Anulado'} /></div>
              {c.vence && <Barra pct={pct} />}
              <div className="pv-cert__m">{fechaPv(c.emision)}{c.medico ? ` · ${c.medico}` : ''}
                {c.vence && <><br />Vence: {fechaPv(c.vence)}{dias !== null && (dias < 0 ? <> · <strong>vencido</strong></> : ` · ${dias} d`)}</>}</div>
              {(c.destino || c.apostilla) && <div className={`ap-chip${c.apostilla === 'pendiente' ? ' ap-chip--pend' : ''}`}
                title={c.apostilla === 'listo' ? 'Apostillado por el MIREX' : c.apostilla ? 'Para apostillar: esperando el MIREX' : undefined}>
                {c.destino ? <><Icono n="plane" /> {c.destino}</> : 'Apostilla'}
                {c.apostilla && <SelloApostilla estado={c.apostilla} tam={24} animar={false} />}</div>}
              <div className="pv-acts">
                <Act ico="file-text" t="Ver PDF" onClick={() => window.open(`/certificados/${c.id}?pdf=1`, '_blank', 'noopener')} />
                <Act to={`/certificados/${c.id}`} ico="eye" t="Detalle" />
                {activo && editar && <Act to={`/certificados?editar=${c.id}`} ico="pencil" t="Editar" />}
                {c.qr && <Act ico="link" t="Copiar enlace QR" onClick={() => void copiar(`${location.origin}${rutaValidar('certificado', c.qr!)}`)} />}
              </div>
            </article>
          );
        })}
      </div>
      <div className="pv-foot"><Btn to={`/certificados?paciente=${id}`} ico="arrow-right" txt="Ver todos en Certificados" /></div>
    </>
  );
}

export function Facturacion({ d, id, crear }: P & { crear: boolean }) {
  const totalF = d.facturas.reduce((a, f) => a + f.total, 0);
  const totalP = d.facturas.reduce((a, f) => a + f.pagado, 0);
  const cta = crear ? <Btn to={`/ventas/nueva?paciente=${id}`} ico="plus" txt="Nueva factura" v="primary" /> : undefined;
  const hc = d.paciente.hc;
  return (
    <>
      <Cabecera ico="credit-card" titulo="Facturación" cta={cta} />
      <div className="pv-money">
        <div className="pv-money__c"><small>Total facturado</small><b>{rd(totalF)}</b></div>
        <div className="pv-money__c pv-money__c--ok"><small>Total pagado</small><b>{rd(totalP)}</b><Barra pct={totalF > 0 ? Math.round((totalP / totalF) * 100) : 0} /></div>
        <div className={`pv-money__c${d.saldo > 0 ? ' pv-money__c--debt' : ''}`}><small>Saldo pendiente</small><b>{rd(d.saldo)}</b></div>
      </div>
      {hc?.seguro && <div className="pv-note"><Icono n="shield-check" /> <strong>Seguro:</strong> {hc.seguro}{hc.poliza && ` · Póliza ${hc.poliza}`}</div>}
      {!!d.sin_informe?.length && <>{/* fin-13g: lo que ya tiene orden y aún no tiene su informe */}
        <Cabecera ico="file-clock" titulo="Servicios facturados sin informe" sub="Con su orden (facturados, cubiertos o por facturar) y todavía sin informe firmado o documento emitido." />
        <div className="pv-list">
          {d.sin_informe.map((x, i) => (
            <Item key={x.orden} i={i} ico="file-clock" t={x.estudio || x.servicio}
              s={<>{x.servicio} · {fechaPv(x.fecha)} · {x.registro ? `${x.registro}${x.registro_estado ? ` (${x.registro_estado.replace('_', ' ')})` : ''}` : 'sin abrir'}</>}
              badge={<ChipCobro c={x.cobro} />} acts={x.ruta ? <Act to={x.ruta} ico="eye" t="Abrir" /> : undefined} />
          ))}
        </div>
      </>}
      {!d.facturas.length ? <VacioPv ico="credit-card" txt="Sin facturas registradas para este paciente." /> : (
        <div className="pv-list">
          {d.facturas.map((f, i) => (
            <Item key={f.id} i={i} ico="receipt" t={<>{f.numero ?? '—'}{f.ncf && <> <small className="pv-mono">NCF {f.ncf}</small></>}</>}
              s={<>{fechaPv(f.emision)} · Total <strong>{rd(f.total)}</strong> · Saldo <strong className={f.saldo > 0 ? 'pv-neg' : 'pv-pos'}>{rd(f.saldo)}</strong></>}
              badge={<Badge estado={f.estado} />}
              acts={<Act to={`/ventas/${f.id}`} ico="eye" t="Ver" />} />
          ))}
        </div>
      )}
    </>
  );
}
