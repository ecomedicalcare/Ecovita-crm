import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { type Certificacion, type EstadoPasoCert, type PasoCert } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Alternar, Boton, BotonIcono, Campo, CampoArea, Fecha, Icono, SelloValidado, Tarjeta, toast } from '@/kit';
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
  const titulo = 'm-0 flex items-center gap-2 text-base [&_svg]:size-4';
  return (
    <section className="grid min-w-0 gap-2" aria-labelledby="cert-det-t">
      <small className="text-xs font-bold text-primary dark:text-primary-claro">Paso {p.n} de {total}</small>
      <h2 id="cert-det-t" className="m-0 text-xl">{p.titulo}</h2>
      <p className="m-0 mb-1 text-muted-foreground">{p.desc}</p>
      <Tarjeta clase="gap-4">
        {fin ? <div className="grid justify-items-center gap-4 px-2 py-6 text-center"><SelloValidado texto="CERTIFICADO" tono="ok" detalle="Emisor electrónico autorizado" /><p className="m-0 text-muted-foreground">La DGII autorizó la facturación electrónica. Ya emites e-CF en producción.</p></div> : <>
          {p.auto && <Aviso tono={p.auto.ok === true ? 'ok' : p.auto.ok === false ? 'peligro' : 'aviso'} icono={p.auto.ok === true ? 'circle-check' : p.auto.ok === false ? 'circle-alert' : 'info'}>{p.auto.detalle}</Aviso>}
          <h3 className={titulo}><Icono n="list-checks" /> Qué hacer</h3>
          <ol className="m-0 grid list-decimal gap-2 pl-5 text-sm leading-normal">{p.que_hacer.map((t) => <li key={t}>{t}</li>)}</ol>
          {(p.clave === 'pruebas_datos' || p.clave === 'simulacion' || p.clave === 'completada') && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="font-bold">Ambiente del e-CF</span>
            <div className="flex flex-wrap gap-2">{AMB.map(([k, t]) => <Boton key={k} variante={c.ambiente === k ? 'primary' : 'ghost'} tamano="sm" disabled={oc || c.ambiente === k || !c.puede}
              onClick={() => void hacer(() => api.ambiente(k))}>{t}</Boton>)}</div>
            <Link className="inline-flex min-h-12 items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline dark:text-primary-claro [&>svg]:size-4" to="/configuracion/finanzas?s=ecf">Probar conexión y activar <Icono n="arrow-right" /></Link></div>}
          {(p.clave === 'pruebas_datos' || p.clave === 'simulacion') && c.conteo.length > 0 && <ul className="m-0 grid list-none gap-2 p-0">{c.conteo.map((x) => (
            <li key={x.tipo} className="flex flex-wrap items-center gap-2 text-sm"><b>{x.tipo}</b><Insignia tono="ok">{x.aceptados} aceptado(s)</Insignia>{x.rechazados > 0 && <Insignia tono="peligro">{x.rechazados} rechazado(s)</Insignia>}
              {x.otros > 0 && <Insignia tono="info">{x.otros} esperando</Insignia>}</li>))}</ul>}
          {(p.clave === 'urls_recepcion' || p.clave === 'urls_produccion') && <dl className="m-0 grid gap-2">{([['Recepción', c.urls.recepcion], ['Aprobación comercial', c.urls.aprobacion], ['Autenticación', c.urls.autenticacion]] as const).map(([t, u]) => (
            <div key={t}><dt className="text-xs font-bold text-muted-foreground">{t}</dt><dd className="m-0 mt-1 flex min-w-0 items-center gap-2">
              <code className="min-w-0 flex-auto rounded-md bg-muted px-2 py-1 font-mono text-xs wrap-anywhere">{u}</code><BotonIcono icono="copy" etiqueta={`Copiar URL de ${t}`} onClick={() => copiar(u)} /></dd></div>))}</dl>}
          {manual && c.puede && <div className="grid gap-4 border-t border-dashed border-border pt-4">
            <Alternar etiqueta="Estado del paso" opciones={ESTADOS} valor={f.estado} onCambiar={(v) => setF({ ...f, estado: v as EstadoPasoCert })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="N.º de solicitud o referencia" maxLength={80} value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} />
              <Fecha etiqueta="Fecha" valor={f.fecha} onCambiar={(v) => setF({ ...f, fecha: v })} />
            </div>
            <CampoArea etiqueta="Nota" rows={2} maxLength={500} value={f.nota} onChange={(e) => setF({ ...f, nota: e.target.value })} contador="cerca"
              ayuda={p.por ? `Última vez: ${p.por}${p.actualizado ? ` · ${new Date(p.actualizado).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}` : undefined} />
          </div>}
        </>}
      </Tarjeta>
      <div className="flex flex-wrap justify-between gap-2">
        <Boton variante="ghost" icono="arrow-left" disabled={p.n === 1} onClick={() => ir(p.n - 1)} className="mr-auto">Paso anterior</Boton>
        {manual && c.puede && !fin && <Boton variante="ghost" ocupado={oc} onClick={() => void guardar(false)}>Guardar</Boton>}
        {p.n < total ? <Boton variante="primary" ocupado={oc} onClick={() => (manual && c.puede ? void guardar(true) : ir(p.n + 1))}>{manual && c.puede ? 'Guardar y seguir' : 'Siguiente'} <Icono n="arrow-right" /></Boton>
          : !fin && c.puede && <Boton variante="primary" icono="award" ocupado={oc} onClick={() => void hacer(() => api.marcar({ paso: p.clave, ...f, estado: 'listo' }))}>Finalizar certificación</Boton>}
      </div>
    </section>
  );
}
