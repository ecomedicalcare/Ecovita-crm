import { type ReactNode } from 'react';
import { AMBIENTES_ECF } from '@ecovita/shared';
import { Alternar, Boton, BotonEnlace, Campo, Cargando, Icono, Interruptor, Rotulo, Tarjeta, confirmar, nf, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { MarcoSeccion, useSeccion } from '../../secciones/useSeccion';
import * as api from './api';
import { Certificado, Proveedor } from './Credenciales';
import { Verificacion } from './Verificacion';
import { AYUDA, CAMPOS, CELDA, CELDA_PRINCIPAL, ITEM_TEXTO, LOGO_CELDA, VISTAZO } from '../../clases';
import { FILA_ACTIVAR } from './clases';

/**
 * Configuraciones › Finanzas › Facturación electrónica (fin-5b): el asistente con el que la clínica configura el e-CF
 * por su cuenta y comprueba que todo funciona antes de activarlo. Mientras no se active se factura con la serie B.
 * 1 requisitos · 2 conector y ambiente · 3 certificado o proveedor · 4 secuencias e-NCF · 5 verificar · 6 activar.
 */
function Paso({ n, titulo, desc, listo, children }: { n: number; titulo: string; desc: string; listo: boolean | null; children: ReactNode }) {
  return (
    <Tarjeta aria-labelledby={`ecfP${n}`} clase="gap-4">
      <header className="flex min-w-0 items-start gap-3">
        <span className={cn('grid size-8 flex-none place-items-center rounded-full font-extrabold [&_svg]:size-4', listo ? 'bg-ok text-white' : 'bg-primary/13 text-primary')}>{listo ? <Icono n="check" /> : n}</span>
        <div className="min-w-0 flex-1"><h3 id={`ecfP${n}`} className="m-0 text-base font-bold">{titulo}</h3><p className="m-0 mt-0.5 text-sm text-muted-foreground">{desc}</p></div>
        {listo !== null && <Insignia tono={listo ? 'ok' : 'neutro'} className="flex-none">{listo ? 'Listo' : 'Pendiente'}</Insignia>}</header>
      <div className="grid min-w-0 justify-items-start gap-3 [&>*]:max-w-full">{children}</div>
    </Tarjeta>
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
    <MarcoSeccion s={s} titulo="facturación electrónica">{() => {
      if (!e) return <Cargando />;
      const directo = s.b<string>('ecf_conector') === 'directo', req = s.b<boolean>('ecf_req_autorizacion') && s.b<boolean>('ecf_req_certificado');
      const cred = directo ? !!e.certificado && e.certificado.dias >= 0 : e.clave_api && !!e.proveedor.url, sec = e.secuencias.some((x) => x.codigo === 'E32' && x.disponibles > 0);
      return <>
        <section className={VISTAZO} aria-label="Estado">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n={e.modo === 'electronico' ? 'shield-check' : 'receipt-text'} /></span>
            <div><small>Hoy se factura con</small><b>{e.modo === 'electronico' ? 'e-CF (facturación electrónica)' : 'NCF de papel (serie B)'}</b><span>{[e.razon_social, e.rnc_emisor && `RNC ${e.rnc_emisor}`].filter(Boolean).join(' · ')}</span></div></div>
          <div className={CELDA}><small>Conector</small><b>{e.conector === 'directo' ? 'Directo a la DGII' : e.proveedor.nombre || 'Proveedor'}</b><span>{AMBIENTES_ECF.find(([k]) => k === e.ambiente)?.[1]}</span></div>
          <div className={CELDA}><small>Verificación</small><b className={e.vigente ? 'text-ok-texto' : ''}>{e.vigente ? 'Correcta y vigente' : e.ultima ? (e.ultima.ok ? 'Hay que repetirla' : 'Con errores') : 'Sin verificar'}</b><span>{e.ultima ? new Date(e.ultima.fecha).toLocaleDateString('es-DO') : 'paso 5'}</span></div>
        </section>
        <Paso n={1} titulo="Requisitos de la DGII" desc="Lo que debes tener antes de empezar" listo={req}>
          <ul className="m-0 grid w-full list-none gap-3 p-0 [&_li]:flex [&_li]:items-start [&_li]:gap-3">
            <li><Interruptor checked={s.b<boolean>('ecf_req_autorizacion')} onChange={(x) => s.poner('ecf_req_autorizacion', x.target.checked)} aria-label="Autorizado como emisor electrónico" />
              <span className={ITEM_TEXTO}><b>Autorizado como emisor electrónico</b><small>Oficina Virtual de la DGII › Facturación electrónica › Solicitud de emisor. Pasa el set de pruebas y la certificación.</small></span></li>
            <li><Interruptor checked={s.b<boolean>('ecf_req_certificado')} onChange={(x) => s.poner('ecf_req_certificado', x.target.checked)} aria-label="Tengo el certificado digital" />
              <span className={ITEM_TEXTO}><b>Certificado digital para procedimiento tributario</b><small>De una entidad autorizada por INDOTEL (p. ej. Avansi, Cámara de Comercio de Santo Domingo, DigiFirma), en archivo .p12 / .pfx con su clave.</small></span></li>
          </ul>
        </Paso>
        <Paso n={2} titulo="Conector y ambiente" desc="Cómo se envían los e-CF y a qué ambiente de la DGII" listo={null}>
          <div className={cn(CAMPOS, 'w-full')}>
            <div className="flex min-w-0 flex-col gap-2"><Rotulo>Conector</Rotulo><Alternar etiqueta="Conector" valor={s.b<string>('ecf_conector')} onCambiar={(v) => s.poner('ecf_conector', v)}
              opciones={[{ valor: 'directo', etiqueta: 'Directo a la DGII', icono: 'landmark' }, { valor: 'proveedor', etiqueta: 'Proveedor (JSON)', icono: 'plug' }]} /></div>
            <div className="flex min-w-0 flex-col gap-2"><Rotulo>Ambiente</Rotulo><Alternar etiqueta="Ambiente" valor={s.b<string>('ecf_ambiente')} onCambiar={(v) => s.poner('ecf_ambiente', v)}
              opciones={AMBIENTES_ECF.map(([v, l]) => ({ valor: v, etiqueta: l.split(' ')[0]! }))} /></div>
          </div>
          <p className={AYUDA}>{directo ? 'Cada e-CF se firma con tu certificado y se envía a la DGII. Sin pago mensual.' : 'Un proveedor certificado recibe la factura en JSON, la firma y la envía. Suele cobrar mensual o por factura.'} Empieza en <b>Pruebas</b>, sigue con <b>Certificación</b> y al final <b>Producción</b>.</p>
          {directo && <details className="w-full text-sm"><summary className="mb-2 cursor-pointer text-muted-foreground">Direcciones de la DGII (avanzado)</summary><div className={CAMPOS}>
            {([['ecf_url_base', 'Servicios e-CF'], ['ecf_url_fc', 'Factura de consumo (RFCE)'], ['ecf_url_estatus', 'Estado de los servicios']] as const).map(([k, l]) => (
              <Campo key={k} etiqueta={l} value={s.b<string>(k)} onChange={(x) => s.poner(k, x.target.value.trim())} />))}</div></details>}
        </Paso>
        <Paso n={3} titulo={directo ? 'Certificado digital' : 'Datos del proveedor'} desc={directo ? 'Sube el .p12 / .pfx: se comprueba y se guarda cifrado' : 'URL, rutas y la clave de su API'} listo={cred}>
          {directo ? <Certificado e={e} recargar={recargar} /> : <Proveedor s={s} e={e} recargar={recargar} />}
        </Paso>
        <Paso n={4} titulo="Secuencias e-NCF" desc="Los rangos E31, E32… que te autorizó la DGII" listo={sec}>
          {e.secuencias.length ? <ul className="m-0 flex list-none flex-wrap gap-2 p-0">{e.secuencias.map((x) => <li key={x.codigo} className={cn('grid min-w-32 rounded-xl border border-border px-3 py-2 [&_span]:text-xs [&_span]:text-muted-foreground', !x.disponibles && 'opacity-60')}><b>{x.codigo}</b><span>{x.disponibles ? `${nf(x.disponibles)} disponibles` : 'sin secuencia'}</span></li>)}</ul>
            : <p className={AYUDA}>Activa los tipos electrónicos en Comprobantes.</p>}
          <BotonEnlace variante="ghost" icono="list-ordered" href="/configuracion/finanzas?s=comprobantes">Ir a Comprobantes</BotonEnlace>
        </Paso>
        <Paso n={5} titulo="Probar conexión con la DGII" desc="Prueba todo en el servidor, paso por paso, sin emitir nada: certificado, firma y autenticación real con la DGII" listo={e.vigente}>
          <Verificacion e={e} pendientes={s.cambios.length} recargar={recargar} />
        </Paso>
        <Paso n={6} titulo="Activar" desc="Solo se puede con una verificación correcta y vigente" listo={e.modo === 'electronico'}>
          {e.modo === 'electronico' ? <div className={FILA_ACTIVAR}><p><Icono n="badge-check" /> La facturación electrónica está <b>activa</b>.</p><Boton variante="danger-ghost" icono="undo-2" onClick={() => void modo(false)}>Volver al NCF de papel</Boton></div>
            : <div className={FILA_ACTIVAR}><p>{e.puede_activar ? 'Todo verificado. Al activar, las facturas nuevas salen como e-CF.' : 'Completa los pasos y verifica: el botón se habilita cuando la verificación sale correcta.'}</p>
              <Boton variante="primary" icono="power" disabled={!e.puede_activar || s.cambios.length > 0} onClick={() => void modo(true)}>Activar facturación electrónica</Boton></div>}
        </Paso>
      </>;
    }}</MarcoSeccion>
  );
}
