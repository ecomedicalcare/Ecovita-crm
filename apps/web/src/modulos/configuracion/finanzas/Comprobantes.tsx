import { useState } from 'react';
import type { NcfSecuencia, NcfTipo } from '@ecovita/shared';
import { Boton, Icono, Interruptor, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import * as api from '../api';
import { FormAnular, ListaAnulados } from './Anulados';
import { FormSecuencia } from './FormSecuencia';
import { Padron } from './Padron';
import { Secuencias } from './Secuencias';
import './finanzas.css';

/**
 * Finanzas › Comprobantes (fin-2, docs/plan-finanzas.md) = tab «NCF» de Facturación del CRM, ampliado: secuencias NCF y
 * e-NCF autorizadas, qué tipos se usan, anulados del 608, el tipo según el cliente, avisos y la numeración interna.
 */
const TIPO_CLIENTE: [string, string, string][] = [['ncf_tipo_consumidor', 'Paciente / consumidor final', 'ventas'], ['ncf_tipo_contribuyente', 'Empresa o contribuyente con RNC', 'ventas'], ['ncf_tipo_gobierno', 'Institución del Estado', 'ventas']];

export function Comprobantes() {
  const s = useSeccion('comprobantes');
  const { datos: d, recargar } = useConsulta(api.CLAVE_NCF, api.ncf, { mantener: true });
  const [form, setForm] = useState<Partial<NcfSecuencia> | null>(null), [anular, setAnular] = useState<NcfSecuencia | null>(null);
  const tipo = async (t: NcfTipo, on: boolean) => { try { toast('ok', (await api.tipoNcf(t.id, on)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); } };
  return (
    <MarcoSeccion s={s} titulo="Comprobantes">{() => {
      if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
      const sec = d.secuencias, mal = sec.filter((x) => x.estado === 'agotada' || x.estado === 'vencida'), ojo = sec.filter((x) => x.estado === 'por_agotarse' || x.estado === 'por_vencer');
      const disp = sec.filter((x) => x.activo && x.estado !== 'vencida').reduce((a, x) => a + x.disponibles, 0), activos = d.tipos.filter((t) => t.activo);
      const opciones = (uso: string) => activos.filter((t) => t.uso === uso);
      return <>
        <section className="cfg-hero" aria-label="De un vistazo">
          <div className="cfg-hero__main"><span className="cfg-hero__logo"><Icono n="receipt-text" /></span><div><small>Comprobantes</small><b>{nf(disp)} disponibles</b><span>en {sec.filter((x) => x.activo).length} secuencias activas</span></div></div>
          <div><small>Atención</small><b className="cfg-inv-n"><span className="is-danger">{mal.length}</span> agotadas o vencidas · <span className="is-warn">{ojo.length}</span> por acabarse</b><span>avisos también en la campanita</span></div>
          <div><small>Tipos en uso</small><b>{activos.map((t) => t.codigo).join(' · ') || 'Ninguno'}</b><span>{d.anulados.length} anulaci{d.anulados.length === 1 ? 'ón registrada' : 'ones registradas'}</span></div>
        </section>
        <Tarjeta id="cfgNcfSec" icono="list-ordered" tinte="blue" titulo="Secuencias autorizadas" desc="Rangos que autorizó la DGII; de aquí sale el número de cada factura, en orden y sin repetirse"
          extra={<Boton variante="primary" icono="plus" onClick={() => setForm({})}>Nueva secuencia</Boton>}>
          <Secuencias lista={sec} editar={setForm} anular={setAnular} recargar={recargar} />
        </Tarjeta>
        <Tarjeta id="cfgNcfDef" icono="user-check" tinte="teal" titulo="Comprobante según el cliente" desc="El que se propone al facturar (se puede cambiar en cada factura)">
          <div className="cfg-hub-grid">{TIPO_CLIENTE.map(([k, l]) => (
            <label key={k} className="ck-field"><span className="ck-lbl">{l}</span><select className="ck-select" value={s.b<string>(k)} onChange={(e) => s.poner(k, e.target.value)}>
              {opciones('ventas').every((t) => t.codigo !== s.b<string>(k)) && <option value={s.b<string>(k)}>{s.b<string>(k)} (no activo)</option>}
              {opciones('ventas').map((t) => <option key={t.id} value={t.codigo}>{t.codigo} · {t.nombre}</option>)}</select></label>))}</div>
        </Tarjeta>
        <Tarjeta id="cfgNcfAvisos" icono="bell-ring" tinte="amber" titulo="Avisos y numeración interna" desc="Cuándo avisar y cómo se numeran los documentos que no llevan NCF">
          <div className="cfg-hub-grid">
            <label className="ck-field"><span className="ck-lbl">Avisar vencimientos con</span><span className="cfg-sufijo"><input className="ck-input" type="number" min={1} max={180} value={s.b<number>('ncf_alerta_vence_dias')}
              onChange={(e) => s.poner('ncf_alerta_vence_dias', Math.max(1, Math.min(180, Number(e.target.value) || 30)))} /><em>días de anticipación</em></span></label>
            <label className="ck-field"><span className="ck-lbl">Alerta de agotamiento (secuencias nuevas)</span><span className="cfg-sufijo"><input className="ck-input" type="number" min={1} value={s.b<number>('ncf_alerta_restantes')}
              onChange={(e) => s.poner('ncf_alerta_restantes', Math.max(1, Number(e.target.value) || 20))} /><em>números</em></span></label>
            {([['fact_prefijo_interno', 'Factura interna'], ['cot_prefijo', 'Cotización'], ['rec_prefijo', 'Recibo de pago']] as const).map(([k, l]) => (
              <label key={k} className="ck-field"><span className="ck-lbl">Prefijo · {l}</span><input className="ck-input" maxLength={6} value={s.b<string>(k)} onChange={(e) => s.poner(k, e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
                <small className="cfg-hint">Ej.: {s.b<string>(k) || 'DOC'}-{new Date().getFullYear()}-00001</small></label>))}
          </div>
        </Tarjeta>
        <Tarjeta id="cfgNcfTipos" icono="layers" tinte="violet" titulo="Tipos de comprobante" desc="Activa los electrónicos (e-CF) que usa la clínica; los de papel (serie B) ya no se emiten desde el 15-nov-2026 (Ley 32-23) y quedan para consultar lo histórico">
          <ul className="cfg-ncf-tipos">{[...d.tipos].sort((a, b) => Number(b.electronico) - Number(a.electronico)).map((t) => (
            <li key={t.id} className={`${t.activo ? 'is-on' : ''}${t.electronico ? '' : ' is-papel'}`}><span className="cfg-ncf-serie">{t.codigo}</span><span><b>{t.nombre}</b><small>{t.electronico ? t.descripcion : 'Papel · ya no se emite'}{t.secuencias ? ` · ${t.secuencias} secuencia${t.secuencias === 1 ? '' : 's'}` : ''}</small></span>
              <Interruptor checked={t.activo} disabled={!t.electronico && !t.activo} aria-label={`Usar ${t.codigo}`} onChange={(e) => void tipo(t, e.target.checked)} /></li>))}</ul>
        </Tarjeta>
        <Padron />
        <Tarjeta id="cfgNcfAnul" icono="ban" tinte="rose" titulo="Comprobantes anulados" desc="Se informan a la DGII en el formato 608; anula desde el botón de cada secuencia">
          <ListaAnulados lista={d.anulados} />
        </Tarjeta>
        <FormSecuencia inicial={form} tipos={d.tipos} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />
        <FormAnular sec={anular} onCerrar={() => setAnular(null)} onGuardado={() => { setAnular(null); recargar(); }} />
      </>;
    }}</MarcoSeccion>
  );
}
