import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { type Certificacion, type EstadoPasoCert, type PasoCert } from '@ecovita/shared';
import { Alternar, Boton, Icono, SelloValidado, toast } from '@/kit';
import * as api from './api';

/**
 * El paso abierto (fin-6): «Paso N de 12», qué pide la DGII y qué hacer, lo que el sistema ya comprobó, el avance de los
 * e-CF de prueba, las URLs de recepción y, en los pasos que se hacen en la Oficina Virtual, el estado con su nota,
 * número de solicitud y fecha. Abajo, «Paso anterior» y «Siguiente».
 */
const ESTADOS = [{ valor: 'pendiente', etiqueta: 'Pendiente' }, { valor: 'en_curso', etiqueta: 'En curso' }, { valor: 'listo', etiqueta: 'Listo', icono: 'check' }];
const AMB = [['pruebas', 'Pruebas'], ['certificacion', 'Certificación'], ['produccion', 'Producción']] as const;

export function Detalle({ c, p, ir, recargar }: { c: Certificacion; p: PasoCert; ir: (n: number) => void; recargar: () => void }) {
  const [f, setF] = useState({ estado: p.estado, nota: p.nota, referencia: p.referencia, fecha: p.fecha ?? '' }), [oc, setOc] = useState(false);
  useEffect(() => setF({ estado: p.estado, nota: p.nota, referencia: p.referencia, fecha: p.fecha ?? '' }), [p]);
  const total = c.pasos.length, manual = p.modo !== 'auto', fin = p.clave === 'completada' && p.estado === 'listo';
  const hacer = async (fn: () => Promise<{ mensaje: string }>, siguiente = false) => {
    setOc(true);
    try { toast('ok', (await fn()).mensaje); recargar(); if (siguiente && p.n < total) ir(p.n + 1); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  const guardar = (sig: boolean) => hacer(() => api.marcar({ paso: p.clave, ...f }), sig);
  const copiar = (t: string) => void navigator.clipboard?.writeText(t).then(() => toast('ok', 'Copiado.')).catch(() => toast('error', 'No se pudo copiar.'));
  return (
    <section className="cert-det" aria-labelledby="cert-det-t">
      <small className="cert-det__n">Paso {p.n} de {total}</small>
      <h2 id="cert-det-t">{p.titulo}</h2>
      <p className="cert-det__d">{p.desc}</p>
      <div className="ck-card cert-caja">
        {fin ? <div className="cert-fin"><SelloValidado texto="CERTIFICADO" tono="ok" detalle="Emisor electrónico autorizado" /><p>La DGII autorizó la facturación electrónica. Ya emites e-CF en producción.</p></div> : <>
          {p.auto && <p className={`cert-auto is-${p.auto.ok === true ? 'ok' : p.auto.ok === false ? 'mal' : 'aviso'}`}>
            <Icono n={p.auto.ok === true ? 'circle-check' : p.auto.ok === false ? 'circle-alert' : 'info'} /><span>{p.auto.detalle}</span></p>}
          <h3><Icono n="list-checks" /> Qué hacer</h3>
          <ol className="cert-hacer">{p.que_hacer.map((t) => <li key={t}>{t}</li>)}</ol>
          {(p.clave === 'pruebas_datos' || p.clave === 'simulacion' || p.clave === 'completada') && <div className="cert-amb">
            <span>Ambiente del e-CF</span>
            <div className="cert-amb__ops">{AMB.map(([k, t]) => <Boton key={k} variante={c.ambiente === k ? 'primary' : 'ghost'} tamano="sm" disabled={oc || c.ambiente === k || !c.puede}
              onClick={() => void hacer(() => api.ambiente(k))}>{t}</Boton>)}</div>
            <Link className="inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline dark:text-primary-claro [&>svg]:size-4" to="/configuracion/finanzas?s=ecf">Probar conexión y activar <Icono n="arrow-right" /></Link></div>}
          {(p.clave === 'pruebas_datos' || p.clave === 'simulacion') && c.conteo.length > 0 && <ul className="cert-conteo">{c.conteo.map((x) => (
            <li key={x.tipo}><b>{x.tipo}</b><span className="ck-tag ck-tag--ok">{x.aceptados} aceptado(s)</span>{x.rechazados > 0 && <span className="ck-tag ck-tag--danger">{x.rechazados} rechazado(s)</span>}
              {x.otros > 0 && <span className="ck-tag ck-tag--info">{x.otros} esperando</span>}</li>))}</ul>}
          {(p.clave === 'urls_recepcion' || p.clave === 'urls_produccion') && <dl className="cert-urls">{([['Recepción', c.urls.recepcion], ['Aprobación comercial', c.urls.aprobacion], ['Autenticación', c.urls.autenticacion]] as const).map(([t, u]) => (
            <div key={t}><dt>{t}</dt><dd><code>{u}</code><button type="button" className="ck-iconbtn" aria-label={`Copiar URL de ${t}`} title="Copiar" onClick={() => copiar(u)}><Icono n="copy" /></button></dd></div>))}</dl>}
          {manual && c.puede && <div className="cert-form">
            <Alternar etiqueta="Estado del paso" opciones={ESTADOS} valor={f.estado} onCambiar={(v) => setF({ ...f, estado: v as EstadoPasoCert })} />
            <div className="cert-form__dos">
              <label className="ck-field"><span className="ck-lbl">N.º de solicitud o referencia</span><input className="ck-input" maxLength={80} value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} /></label>
              <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
            </div>
            <label className="ck-field"><span className="ck-lbl">Nota</span><textarea className="ck-input" rows={2} maxLength={500} value={f.nota} onChange={(e) => setF({ ...f, nota: e.target.value })} /></label>
            {p.por && <small className="ck-hint">Última vez: {p.por}{p.actualizado ? ` · ${new Date(p.actualizado).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}</small>}
          </div>}
        </>}
      </div>
      <div className="cert-nav">
        <Boton variante="ghost" icono="arrow-left" disabled={p.n === 1} onClick={() => ir(p.n - 1)}>Paso anterior</Boton>
        {manual && c.puede && !fin && <Boton variante="ghost" ocupado={oc} onClick={() => void guardar(false)}>Guardar</Boton>}
        {p.n < total ? <Boton variante="primary" ocupado={oc} onClick={() => (manual && c.puede ? void guardar(true) : ir(p.n + 1))}>{manual && c.puede ? 'Guardar y seguir' : 'Siguiente'} <Icono n="arrow-right" /></Boton>
          : !fin && c.puede && <Boton variante="primary" icono="award" ocupado={oc} onClick={() => void hacer(() => api.marcar({ paso: p.clave, ...f, estado: 'listo' }))}>Finalizar certificación</Boton>}
      </div>
    </section>
  );
}
