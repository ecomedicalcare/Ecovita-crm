import { useState } from 'react';
import { Boton, Icono } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Formato 606 del mes: compras y gastos con NCF, cada fila con su tipo de bienes, montos, ITBIS (facturado, retenido, al
 * costo, por adelantar), ISR retenido y forma de pago, y lo que le falta. El TXT para la herramienta de la DGII lleva
 * solo las filas completas; descargarlo queda en la bitácora. URL: ?mes=AAAA-MM.
 */
const mesActual = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 7);
const mesTxt = (m: string) => new Date(`${m}-15T12:00`).toLocaleDateString('es-DO', { month: 'long', year: 'numeric' });

export function Reporte606() {
  const [mes, setMes] = useState(mesActual()), [oc, setOc] = useState(false);
  const { datos: r, error } = useConsulta(`/api/compras/r606?periodo=${mes}`, () => api.r606(mes), { mantener: true });
  const pend = r ? r.filas.length - r.listos : 0;
  const bajar = async () => { setOc(true); try { await api.bajarTxt606(mes); } catch (e) { (await import('@/kit')).toast('error', (e as Error).message); } finally { setOc(false); } };
  return (
    <div className="ck-apilado">
      <section className="ck-sec ts-gbarra">
        <label className="ck-field cp-mes"><span className="ck-lbl">Mes</span><input className="ck-input" type="month" max={mesActual()} value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} /></label>
        <Boton variante="primary" icono="download" ocupado={oc} disabled={!r || !r.listos} onClick={() => void bajar()}>Descargar TXT del 606</Boton>
      </section>
      <section className="ck-sec ts-pulso" aria-label={`606 de ${mesTxt(mes)}`}>
        {([['list-checks', 'Registros listos', r ? `${r.listos} de ${r.filas.length}` : '—'], ['receipt', 'Monto facturado', r ? api.dinero(r.totales.total ?? 0) : '—'],
          ['percent', 'ITBIS facturado', r ? api.dinero(r.totales.itbis ?? 0) : '—'], ['landmark', 'Retenido (ITBIS + ISR)', r ? api.dinero((r.totales.itbis_retenido ?? 0) + (r.totales.isr_retenido ?? 0)) : '—']] as const).map(([ic, t, v]) => (
          <div key={t} className="ck-card ts-kpi"><span><Icono n={ic} /></span><small>{t}</small><b>{v}</b></div>))}
      </section>
      {pend > 0 && <p className="ck-card cp-aviso"><Icono n="triangle-alert" /> {pend} registro{pend === 1 ? '' : 's'} con pendientes: no entran en el TXT hasta corregirlos (ábrelos en Compras o en Tesorería › Gastos).</p>}
      {r && !r.rnc_emisor && <p className="ck-card cp-aviso"><Icono n="triangle-alert" /> Falta el RNC de la clínica en Configuraciones › Mi empresa: sin él no se genera el TXT.</p>}
      <section className="ck-card ck-lista" aria-busy={!r}>
        {error && !r ? <div className="ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>
          : !r ? <div className="eco-esqueleto"><i /><i /></div>
            : !r.filas.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="file-spreadsheet" /></div><div className="ck-empty__t">Sin compras con NCF en {mesTxt(mes)}</div>
              <div className="ck-empty__s">Si no hubo compras, la DGII igual pide enviar el 606 «sin movimiento» desde la Oficina Virtual.</div></div>
              : <div className="ck-filas-cont"><div className="ck-filas is-sinchk cp-606" role="table" aria-label={`606 de ${mesTxt(mes)}`}>
                <div className="ck-fila is-cab" role="row"><span>Comprobante</span><span>Proveedor</span><span>Tipo · fechas</span><span>Monto</span><span>ITBIS</span><span>Retenido</span><span className="ck-fila__acts">Estado</span></div>
                {r.filas.map((f) => (
                  <div key={`${f.origen}${f.id}`} role="row" className="ck-fila">
                    <div className="ck-fila__t"><b className="ck-code">{f.ncf || '—'}</b><small>{f.origen === 'compra' ? 'Compra' : 'Gasto'} {f.numero}</small></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Proveedor</span><b>{f.proveedor || '—'}</b><small>{f.rnc || 'Sin RNC'}</small></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Tipo · fechas</span><b>{f.tipo_bienes} · forma {f.forma}</b><small>{api.fd(f.fecha)}{f.fecha_pago ? ` · pagado ${api.fd(f.fecha_pago)}` : ''}</small></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Monto</span><b className="vt-num">{api.dinero(f.total)}</b><small>{f.servicios ? `Serv. ${api.dinero(f.servicios)}` : ''}{f.servicios && f.bienes ? ' · ' : ''}{f.bienes ? `Bienes ${api.dinero(f.bienes)}` : ''}</small></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">ITBIS</span><b className="vt-num">{api.dinero(f.itbis)}</b><small>{f.itbis_costo ? 'al costo' : f.itbis ? 'por adelantar' : ''}</small></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Retenido</span><b className="vt-num">{api.dinero(f.itbis_retenido + f.isr_retenido)}</b>{f.isr_tipo && <small>ISR tipo {f.isr_tipo}</small>}</div>
                    <div className="ck-fila__acts cp-estado">{f.problemas.length ? <span className="ck-tag ck-tag--warn" title={f.problemas.join(' · ')}><Icono n="triangle-alert" /> {f.problemas[0]}</span>
                      : <span className="ck-tag ck-tag--ok"><Icono n="check" /> Listo</span>}</div>
                  </div>))}
              </div></div>}
      </section>
      <p className="ck-hint"><Icono n="info" /> Revisa el TXT con la herramienta de pre-validación de la DGII y con tu contador antes de enviarlo. Los gastos van como «trabajos y servicios» salvo que cambies su tipo.</p>
    </div>
  );
}
