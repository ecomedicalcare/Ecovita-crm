import { useState } from 'react';
import { Boton, BotonIcono, Icono, Rotulo, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { ModalPlantillas } from '@/modulos/empresas/ModalPlantillas';
import { Tarjeta } from '../empresa/piezas';
import * as api from '../api';
import { AYUDA } from '../clases';

/**
 * Panel de envíos = «Dashboard de envíos WhatsApp» del CRM, ahora de todos los canales (correo, WhatsApp y SMS): enviados,
 * exitosos y fallidos del mes, los últimos 40 con su error en palabras, y «Correo a empresas» (plantillas + últimos envíos).
 */
const CAN: [string, string, string][] = [['todos', 'layers', 'Todos'], ['email', 'mail', 'Correo'], ['whatsapp', 'message-circle', 'WhatsApp'], ['sms', 'smartphone', 'SMS']];
const ICO: Record<string, string> = { email: 'mail', correo: 'mail', whatsapp: 'message-circle', sms: 'smartphone' };
const mal = (e: string) => ['error', 'fallido', 'failed'].includes(e.toLowerCase());
const fh = (f: string) => (f ? new Date(f.replace(' ', 'T')).toLocaleString('es-DO', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');

export function Envios() {
  const [canal, setCanal] = useState('todos'), [plantillas, setPlantillas] = useState(false);
  const { datos: d, error, recargar, actualizando } = useConsulta(api.claveEnvios(canal), () => api.envios(canal), { mantener: true });
  return <>
    <Tarjeta id="cfgNtEnvios" icono="send" tinte="blue" titulo="Panel de envíos" desc="Lo que salió este mes por cada canal y los últimos mensajes, con su error si falló"
      extra={<BotonIcono icono="refresh-cw" etiqueta="Actualizar" onClick={recargar} />}>
      <div className="cfg-hub-chips" role="group" aria-label="Canal">{CAN.map(([v, ic, t]) => <button key={v} type="button" className={`ck-chip${canal === v ? ' is-active' : ''}`} aria-pressed={canal === v} onClick={() => setCanal(v)}><Icono n={ic} /> {t}</button>)}</div>
      {error ? <p className="cfg-hub-res is-mal"><Icono n="circle-x" /><span>{error}</span></p> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <>
        <div className="cfg-hub-stats">
          <div><b>{nf(d.stats.total)}</b><small>Enviados este mes</small></div>
          <div className="is-ok"><b>{nf(d.stats.ok)}</b><small>Exitosos</small></div>
          <div className="is-mal"><b>{nf(d.stats.fallidos)}</b><small>Fallidos</small></div>
        </div>
        {!d.filas.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="inbox" /></div><div className="ck-empty__t">Aún no hay envíos</div><div className="ck-empty__s">Aquí aparecerá cada mensaje que salga por este canal.</div></div>
          : <div className="ck-filas-cont" aria-busy={actualizando}><div className="ck-filas is-sinchk cfg-hub-filas" role="table" aria-label="Últimos envíos">
            <div className="ck-fila is-cab" role="row"><span role="columnheader">Mensaje</span><span role="columnheader">Para</span><span role="columnheader">Estado</span><span role="columnheader">Cuándo</span></div>
            {d.filas.map((x, i) => (
              <div key={x.id} role="row" className="ck-fila" style={{ ['--i' as string]: Math.min(i, 12) }}>
                <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={ICO[x.canal] ?? 'send'} /></span>
                  <div className="ck-rec__t"><b className="ck-rec__name cfg-hub-tipo">{(x.tipo || x.canal).replaceAll('_', ' ')}</b><span className="ck-rec__sub cfg-hub-msg" title={x.mensaje}>{x.mensaje || '—'}</span></div></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Para</span><b>{x.paciente || x.telefono || '—'}</b>{x.paciente && <small>{x.telefono}</small>}</div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag ${mal(x.estado) ? 'ck-tag--danger' : 'ck-tag--ok'}`}>{mal(x.estado) ? 'Falló' : 'Enviado'}</span>
                  {x.proveedor && <small>por {x.proveedor}</small>}
                  {x.error && <small className="cfg-hub-err" title={x.error}>{x.error}</small>}</div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Cuándo</span><b>{fh(x.fecha)}</b></div>
              </div>))}
          </div></div>}
      </>}
    </Tarjeta>
    <Tarjeta id="cfgNtEmpresas" icono="building-2" tinte="teal" titulo="Correo a empresas"
      desc={<>Plantillas para enviar a cada empresa su Reporte de salud y/o sus evaluaciones. Se usan desde <b>Empresas</b>, <b>Reporte de salud</b> y <b>Evaluación médica</b>.</>}
      extra={<Boton variante="primary" icono="mail" onClick={() => setPlantillas(true)}>Plantillas</Boton>}>
      <Rotulo><Icono n="send" /> Últimos envíos a empresas</Rotulo>
      {!d ? null : !d.empresas.length ? <p className={AYUDA}>Todavía no se ha enviado ningún correo a empresas.</p>
        : <ul className="cfg-hub-emp">{d.empresas.map((x, i) => <li key={i}><Icono n={x.ok ? 'circle-check' : 'circle-x'} className={x.ok ? 'is-ok' : 'is-mal'} />
          <span><b>{x.empresa}</b><small>{x.asunto} · {x.destinatarios}</small></span><em>{fh(x.fecha)}</em></li>)}</ul>}
    </Tarjeta>
    <ModalPlantillas abierto={plantillas} onCerrar={() => setPlantillas(false)} />
  </>;
}
