import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AMBIENTES_ECF } from '@ecovita/shared';
import { Alternar, Boton, Icono, Interruptor, confirmar, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { MarcoSeccion, useSeccion } from '../../secciones/useSeccion';
import * as api from './api';
import { Certificado, Proveedor } from './Credenciales';
import { Verificacion } from './Verificacion';
import './ecf.css';

/**
 * Configuraciones › Finanzas › Facturación electrónica (fin-5b): el asistente con el que la clínica configura el e-CF
 * por su cuenta y comprueba que todo funciona antes de activarlo. Mientras no se active se factura con la serie B.
 * 1 requisitos · 2 conector y ambiente · 3 certificado o proveedor · 4 secuencias e-NCF · 5 verificar · 6 activar.
 */
function Paso({ n, titulo, desc, listo, children }: { n: number; titulo: string; desc: string; listo: boolean | null; children: ReactNode }) {
  return (
    <section className={`ck-card ecf-paso${listo ? ' is-listo' : ''}`} aria-labelledby={`ecfP${n}`}>
      <header><span className="ecf-paso__n">{listo ? <Icono n="check" /> : n}</span><div><h3 id={`ecfP${n}`}>{titulo}</h3><p>{desc}</p></div>
        {listo !== null && <span className={`ck-tag ${listo ? 'ck-tag--ok' : ''}`}>{listo ? 'Listo' : 'Pendiente'}</span>}</header>
      <div className="ecf-paso__cuerpo">{children}</div>
    </section>
  );
}

export function FacturacionElectronica() {
  const s = useSeccion('facturacion_electronica');
  const { datos: e, recargar } = useConsulta(api.CLAVE, api.estado, { mantener: true });
  const modo = async (on: boolean) => {
    if (!(await confirmar({ title: on ? '¿Activar la facturación electrónica?' : '¿Volver al NCF de papel?', icon: on ? 'question' : 'warning', confirmButtonText: on ? 'Activar' : 'Volver al papel',
      text: on ? 'Desde ahora las facturas nuevas salen como e-CF (B02 → E32, B01 → E31…).' : 'Las facturas nuevas volverán a salir con la serie B.' })).isConfirmed) return;
    try { toast('ok', (await api.activar(on)).mensaje); recargar(); } catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <MarcoSeccion s={s} titulo="Facturación electrónica">{() => {
      if (!e) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
      const directo = s.b<string>('ecf_conector') === 'directo', req = s.b<boolean>('ecf_req_autorizacion') && s.b<boolean>('ecf_req_certificado');
      const cred = directo ? !!e.certificado && e.certificado.dias >= 0 : e.clave_api && !!e.proveedor.url, sec = e.secuencias.some((x) => x.codigo === 'E32' && x.disponibles > 0);
      return <>
        <section className={`cfg-hero ecf-hero${e.modo === 'electronico' ? ' is-on' : ''}`} aria-label="Estado">
          <div className="cfg-hero__main"><span className="cfg-hero__logo"><Icono n={e.modo === 'electronico' ? 'shield-check' : 'receipt-text'} /></span>
            <div><small>Hoy se factura con</small><b>{e.modo === 'electronico' ? 'e-CF (facturación electrónica)' : 'NCF de papel (serie B)'}</b><span>{[e.razon_social, e.rnc_emisor && `RNC ${e.rnc_emisor}`].filter(Boolean).join(' · ')}</span></div></div>
          <div><small>Conector</small><b>{e.conector === 'directo' ? 'Directo a la DGII' : e.proveedor.nombre || 'Proveedor'}</b><span>{AMBIENTES_ECF.find(([k]) => k === e.ambiente)?.[1]}</span></div>
          <div><small>Verificación</small><b className={e.vigente ? 'ecf-verde' : ''}>{e.vigente ? 'Correcta y vigente' : e.ultima ? (e.ultima.ok ? 'Hay que repetirla' : 'Con errores') : 'Sin verificar'}</b><span>{e.ultima ? new Date(e.ultima.fecha).toLocaleDateString('es-DO') : 'paso 5'}</span></div>
        </section>
        <Paso n={1} titulo="Requisitos de la DGII" desc="Lo que debes tener antes de empezar" listo={req}>
          <ul className="ecf-req">
            <li><Interruptor checked={s.b<boolean>('ecf_req_autorizacion')} onChange={(x) => s.poner('ecf_req_autorizacion', x.target.checked)} aria-label="Autorizado como emisor electrónico" />
              <span><b>Autorizado como emisor electrónico</b><small>Oficina Virtual de la DGII › Facturación electrónica › Solicitud de emisor. Pasa el set de pruebas y la certificación.</small></span></li>
            <li><Interruptor checked={s.b<boolean>('ecf_req_certificado')} onChange={(x) => s.poner('ecf_req_certificado', x.target.checked)} aria-label="Tengo el certificado digital" />
              <span><b>Certificado digital para procedimiento tributario</b><small>De una entidad autorizada por INDOTEL (p. ej. Avansi, Cámara de Comercio de Santo Domingo, DigiFirma), en archivo .p12 / .pfx con su clave.</small></span></li>
          </ul>
        </Paso>
        <Paso n={2} titulo="Conector y ambiente" desc="Cómo se envían los e-CF y a qué ambiente de la DGII" listo={null}>
          <div className="cfg-hub-grid">
            <div className="ck-field"><span className="ck-lbl">Conector</span><Alternar etiqueta="Conector" valor={s.b<string>('ecf_conector')} onCambiar={(v) => s.poner('ecf_conector', v)}
              opciones={[{ valor: 'directo', etiqueta: 'Directo a la DGII', icono: 'landmark' }, { valor: 'proveedor', etiqueta: 'Proveedor (JSON)', icono: 'plug' }]} /></div>
            <div className="ck-field"><span className="ck-lbl">Ambiente</span><Alternar etiqueta="Ambiente" valor={s.b<string>('ecf_ambiente')} onCambiar={(v) => s.poner('ecf_ambiente', v)}
              opciones={AMBIENTES_ECF.map(([v, l]) => ({ valor: v, etiqueta: l.split(' ')[0]! }))} /></div>
          </div>
          <p className="ck-hint">{directo ? 'El CRM firma cada e-CF con tu certificado y lo envía a la DGII. Sin pago mensual.' : 'Un proveedor certificado recibe la factura en JSON, la firma y la envía. Suele cobrar mensual o por factura.'} Empieza en <b>Pruebas</b>, sigue con <b>Certificación</b> y al final <b>Producción</b>.</p>
          {directo && <details className="ecf-avanzado"><summary>Direcciones de la DGII (avanzado)</summary><div className="cfg-hub-grid">
            {([['ecf_url_base', 'Servicios e-CF'], ['ecf_url_fc', 'Factura de consumo (RFCE)'], ['ecf_url_estatus', 'Estado de los servicios']] as const).map(([k, l]) => (
              <label key={k} className="ck-field"><span className="ck-lbl">{l}</span><input className="ck-input" value={s.b<string>(k)} onChange={(x) => s.poner(k, x.target.value.trim())} /></label>))}</div></details>}
        </Paso>
        <Paso n={3} titulo={directo ? 'Certificado digital' : 'Datos del proveedor'} desc={directo ? 'Sube el .p12 / .pfx: se comprueba y se guarda cifrado' : 'URL, rutas y la clave de su API'} listo={cred}>
          {directo ? <Certificado e={e} recargar={recargar} /> : <Proveedor s={s} e={e} recargar={recargar} />}
        </Paso>
        <Paso n={4} titulo="Secuencias e-NCF" desc="Los rangos E31, E32… que te autorizó la DGII" listo={sec}>
          {e.secuencias.length ? <ul className="ecf-sec">{e.secuencias.map((x) => <li key={x.codigo} className={x.disponibles ? '' : 'is-vacia'}><b>{x.codigo}</b><span>{x.disponibles ? `${nf(x.disponibles)} disponibles` : 'sin secuencia'}</span></li>)}</ul>
            : <p className="ck-hint">Activa los tipos electrónicos en Comprobantes.</p>}
          <Link className="ck-btn ck-btn--ghost" to="/configuracion/finanzas?s=comprobantes"><Icono n="list-ordered" /> Ir a Comprobantes</Link>
        </Paso>
        <Paso n={5} titulo="Probar conexión con la DGII" desc="Prueba todo en el servidor, paso por paso, sin emitir nada: certificado, firma y autenticación real con la DGII" listo={e.vigente}>
          <Verificacion e={e} pendientes={s.cambios.length} recargar={recargar} />
        </Paso>
        <Paso n={6} titulo="Activar" desc="Solo se puede con una verificación correcta y vigente" listo={e.modo === 'electronico'}>
          {e.modo === 'electronico' ? <div className="ecf-activar"><p><Icono n="badge-check" /> La facturación electrónica está <b>activa</b>.</p><Boton variante="danger-ghost" icono="undo-2" onClick={() => void modo(false)}>Volver al NCF de papel</Boton></div>
            : <div className="ecf-activar"><p>{e.puede_activar ? 'Todo verificado. Al activar, las facturas nuevas salen como e-CF.' : 'Completa los pasos y verifica: el botón se habilita cuando la verificación sale correcta.'}</p>
              <Boton variante="primary" icono="power" disabled={!e.puede_activar || s.cambios.length > 0} onClick={() => void modo(true)}>Activar facturación electrónica</Boton></div>}
        </Paso>
      </>;
    }}</MarcoSeccion>
  );
}
