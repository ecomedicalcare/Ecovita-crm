import { useState } from 'react';
import type { NcfSecuencia, NcfTipo } from '@ecovita/shared';
import { Boton, Campo, CampoNumero, Cargando, Icono, Interruptor, Seleccion, nf, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import * as api from '../api';
import { FormAnular, ListaAnulados } from './Anulados';
import { FormSecuencia } from './FormSecuencia';
import { Padron } from './Padron';
import { Secuencias } from './Secuencias';
import { CAMPOS, CELDA, CELDA_PRINCIPAL, ITEM, ITEM_TEXTO, LOGO_CELDA, SERIE, VISTAZO } from '../clases';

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
    <MarcoSeccion s={s} titulo="comprobantes">{() => {
      if (!d) return <Cargando />;
      const sec = d.secuencias, mal = sec.filter((x) => x.estado === 'agotada' || x.estado === 'vencida'), ojo = sec.filter((x) => x.estado === 'por_agotarse' || x.estado === 'por_vencer');
      const disp = sec.filter((x) => x.activo && x.estado !== 'vencida').reduce((a, x) => a + x.disponibles, 0), activos = d.tipos.filter((t) => t.activo);
      const opciones = (uso: string) => activos.filter((t) => t.uso === uso);
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="receipt-text" /></span><div><small>Comprobantes</small><b>{nf(disp)} disponibles</b><span>en {sec.filter((x) => x.activo).length} secuencias activas</span></div></div>
          <div className={CELDA}><small>Atención</small><b><em className="text-destructive-texto not-italic">{mal.length}</em> agotadas o vencidas · <em className="text-aviso-texto not-italic">{ojo.length}</em> por acabarse</b><span>avisos también en la campanita</span></div>
          <div className={CELDA}><small>Tipos en uso</small><b>{activos.map((t) => t.codigo).join(' · ') || 'Ninguno'}</b><span>{d.anulados.length} anulaci{d.anulados.length === 1 ? 'ón registrada' : 'ones registradas'}</span></div>
        </section>
        <Tarjeta id="cfgNcfSec" icono="list-ordered" tinte="blue" titulo="Secuencias autorizadas" desc="Rangos que autorizó la DGII; de aquí sale el número de cada factura, en orden y sin repetirse"
          extra={<Boton variante="primary" icono="plus" onClick={() => setForm({})}>Nueva secuencia</Boton>}>
          <Secuencias lista={sec} editar={setForm} anular={setAnular} recargar={recargar} />
        </Tarjeta>
        <Tarjeta id="cfgNcfDef" icono="user-check" tinte="teal" titulo="Comprobante según el cliente" desc="El que se propone al facturar (se puede cambiar en cada factura)">
          <div className={CAMPOS}>{TIPO_CLIENTE.map(([k, l]) => (
            <Seleccion key={k} etiqueta={l} valor={s.b<string>(k)} onCambiar={(v) => s.poner(k, v)} opciones={[
              ...(opciones('ventas').filter((t) => !t.electronico).every((t) => t.codigo !== s.b<string>(k)) ? [{ valor: s.b<string>(k), etiqueta: `${s.b<string>(k)} (no activo)` }] : []),
              ...opciones('ventas').filter((t) => !t.electronico).map((t) => ({ valor: t.codigo, etiqueta: `${t.codigo} · ${t.nombre}` }))]} />))}</div>
        </Tarjeta>
        <Tarjeta id="cfgNcfAvisos" icono="bell-ring" tinte="amber" titulo="Avisos y numeración interna" desc="Cuándo avisar y cómo se numeran los documentos que no llevan NCF">
          <div className={CAMPOS}>
            <CampoNumero etiqueta="Avisar vencimientos con" unidad="días antes" min={1} max={180} valor={s.b<number>('ncf_alerta_vence_dias')}
              onCambiar={(v) => s.poner('ncf_alerta_vence_dias', Math.max(1, Math.min(180, Number(v) || 30)))} />
            <CampoNumero etiqueta="Alerta de agotamiento (secuencias nuevas)" unidad="números" min={1} valor={s.b<number>('ncf_alerta_restantes')}
              onCambiar={(v) => s.poner('ncf_alerta_restantes', Math.max(1, Number(v) || 20))} />
            {([['fact_prefijo_interno', 'Factura interna'], ['cot_prefijo', 'Cotización'], ['rec_prefijo', 'Recibo de pago']] as const).map(([k, l]) => (
              <Campo key={k} etiqueta={`Prefijo · ${l}`} ayuda={`Ej.: ${s.b<string>(k) || 'DOC'}-${new Date().getFullYear()}-00001`} maxLength={6} value={s.b<string>(k)}
                onChange={(e) => s.poner(k, e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />))}
          </div>
        </Tarjeta>
        <Tarjeta id="cfgNcfTipos" icono="layers" tinte="violet" titulo="Tipos de comprobante" desc="Activa los que usa la clínica: se factura con la serie B hasta que actives la facturación electrónica; desde ahí cada tipo sale como su e-CF (B01 → E31, B02 → E32…)">
          <ul className="m-0 grid min-w-0 list-none grid-cols-cfg-tipos-ancho gap-2 p-0">{d.tipos.map((t) => (
            <li key={t.id} className={ITEM}><span className={cn(SERIE, !t.activo && 'bg-muted-foreground')}>{t.codigo}</span><span className={ITEM_TEXTO}><b>{t.nombre}</b><small>{t.descripcion}{t.secuencias ? ` · ${t.secuencias} secuencia${t.secuencias === 1 ? '' : 's'}` : ''}</small></span>
              <Interruptor checked={t.activo} aria-label={`Usar ${t.codigo}`} onChange={(e) => void tipo(t, e.target.checked)} /></li>))}</ul>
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
