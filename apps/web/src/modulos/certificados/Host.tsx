import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Boton, Icono, Modal, toast } from '@/kit';
import { idsZip } from './api';
import type { PedidoCert } from './eventos';
import type { AccCert } from './menus';
import { ModalCert } from './modal/ModalCert';
import { ModalDashboard } from './ModalDashboard';
import { ModalTraducir } from './ModalTraducir';
import { zipCerts, type AvanceZip } from './pdf/archivo';

const ModalDeConsulta = lazy(() => import('./deConsulta/ModalDeConsulta').then((m) => ({ default: m.ModalDeConsulta })));

/** Ventanas del módulo, montadas una vez (lista y detalle): emitir/editar/renovar, traducir, dashboard y descarga masiva ZIP. */
type Zip = { paso: 'elegir' } | { paso: 'armando'; a: AvanceZip } | { paso: 'listo'; ok: number; errores: string[] } | { paso: 'error'; msg: string };
const ESTADOS_ZIP = [['activo', 'Solo activos y vigentes', 'circle-check'], ['vencido', 'Solo vencidos', 'timer-off'], ['anulado', 'Solo anulados', 'ban'], ['todos', 'Todos (máx. 200)', 'layers']] as const;

export function HostCert({ a }: { a: AccCert }) {
  const [pedido, setPedido] = useState<PedidoCert | null>(null);
  const [deCons, setDeCons] = useState<number | null>(null);
  const [trad, setTrad] = useState<number | null>(null);
  const [dash, setDash] = useState(false);
  const [zip, setZip] = useState<Zip | null>(null);
  const [est, setEst] = useState('activo');
  const cancelado = useRef(false);

  const armar = (ids: number[]) => {
    if (!ids.length) { setZip({ paso: 'error', msg: 'No hay certificados para exportar con ese criterio.' }); return; }
    cancelado.current = false;
    setZip({ paso: 'armando', a: { hechos: 0, total: Math.min(ids.length, 200), actual: '' } });
    void zipCerts(ids, (x) => !cancelado.current && setZip({ paso: 'armando', a: x }), () => cancelado.current)
      .then((r) => { if (!r || cancelado.current) return; setZip(r.ok ? { paso: 'listo', ...r } : { paso: 'error', msg: `No se pudo generar ningún PDF. ${r.errores[0] ?? ''}` }); })
      .catch((e: Error) => setZip({ paso: 'error', msg: e.message || 'No se pudo generar el archivo comprimido.' }));
  };
  useEffect(() => {
    const c = (e: Event) => setPedido((e as CustomEvent<PedidoCert>).detail);
    const t = (e: Event) => setTrad((e as CustomEvent<number>).detail);
    const d = () => setDash(true);
    const z = (e: Event) => { const ids = (e as CustomEvent<number[] | null>).detail; if (ids?.length) armar(ids); else setZip({ paso: 'elegir' }); };
    window.addEventListener('cx-cert', c); window.addEventListener('cx-traducir', t); window.addEventListener('cx-dash', d); window.addEventListener('cx-zip', z);
    return () => { window.removeEventListener('cx-cert', c); window.removeEventListener('cx-traducir', t); window.removeEventListener('cx-dash', d); window.removeEventListener('cx-zip', z); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cerrarZip = () => { cancelado.current = true; setZip(null); };
  const pct = zip?.paso === 'armando' ? Math.round((zip.a.hechos / Math.max(1, zip.a.total)) * 100) : zip?.paso === 'listo' ? 100 : 0;
  return (
    <>
      <ModalCert pedido={pedido} op={a.op} onCerrar={() => setPedido(null)} alDeConsulta={setDeCons} />
      {deCons != null && <Suspense fallback={null}><ModalDeConsulta pedido={{ editar: deCons }} op={a.op} onCerrar={() => setDeCons(null)} /></Suspense>}
      <ModalTraducir id={trad} op={a.op} onCerrar={() => setTrad(null)} />
      <ModalDashboard abierto={dash} onCerrar={() => setDash(false)} />
      <Modal abierto={!!zip} onCerrar={cerrarZip} titulo="Descarga Masiva de Certificados" subtitulo="Un PDF por certificado, con el mismo diseño del impreso" icono="package" tamano="sm"
        pie={zip?.paso === 'elegir' ? <><Boton onClick={cerrarZip}>Cancelar</Boton><Boton variante="primary" icono="package" onClick={() => void idsZip(est).then(armar).catch((e: Error) => toast('error', e.message))}>Generar y Descargar ZIP</Boton></>
          : <Boton onClick={cerrarZip}>{zip?.paso === 'armando' ? 'Cancelar' : 'Cerrar'}</Boton>}>
        {zip?.paso === 'elegir' ? <div className="cx-zip">
          <p>Se generará un archivo <strong>ZIP</strong> con los PDFs de los certificados.</p>
          <span className="cx-zip__l">¿Qué certificados incluir?</span>
          <div className="cx-zip__ops" role="radiogroup">{ESTADOS_ZIP.map(([v, l, ic]) => (
            <button type="button" key={v} role="radio" aria-checked={est === v} className={est === v ? 'is-on' : ''} onClick={() => setEst(v)}><Icono n={ic} /> {l}</button>))}</div>
          <p className="cx-zip__nota"><Icono n="triangle-alert" /> La generación puede tomar varios segundos dependiendo de la cantidad de certificados.</p>
        </div> : <div className="cx-zip" aria-live="polite">
          {zip?.paso === 'error' ? <p className="cx-zip__msg is-error"><Icono n="circle-alert" /> {zip.msg}</p> : <>
            <div className="cx-zip__fila"><b>{zip?.paso === 'armando' ? `Generando PDF ${Math.min(zip.a.hechos + 1, zip.a.total)} de ${zip.a.total}` : '¡ZIP descargado!'}</b><span>{pct}%</span></div>
            <div className="ck-bar"><i style={{ width: `${Math.max(pct, 3)}%` }} /></div>
            {zip?.paso === 'armando' && zip.a.actual && <p className="cx-zip__msg">{zip.a.actual}</p>}
            {zip?.paso === 'listo' && <ul className="cx-zip__res"><li><Icono n="file-check-2" /> {zip.ok} certificado{zip.ok === 1 ? '' : 's'} en PDF — el archivo comprimido está listo.</li>
              {zip.errores.length > 0 && <li className="is-error"><Icono n="circle-alert" /> {zip.errores.length} con error (ver _errores.txt)</li>}</ul>}
          </>}
        </div>}
      </Modal>
    </>
  );
}
