import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icono } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { Detalle } from './Detalle';
import { Pasos } from './Pasos';
import './certificacion.css';

/**
 * Finanzas › Certificación e-CF (fin-6, pedido de Carlos 25-nov-2026): el proceso de la DGII para ser emisor electrónico,
 * paso por paso y con su avance en vivo (lo automático se comprueba con los datos del sistema). Aviso arriba del ambiente
 * en que se está facturando. El paso abierto va en ?paso=.
 */
export default function PaginaCertificacion() {
  const { datos: c, error, recargar } = useConsulta(api.CLAVE, api.leer, { mantener: true }), [sp, setSp] = useSearchParams();
  const primero = c ? (c.pasos.find((x) => x.estado !== 'listo')?.n ?? c.pasos.length) : 1;
  const [abierto, setAbierto] = useState(Number(sp.get('paso')) || 0);
  useEffect(() => { if (!abierto && c) setAbierto(primero); }, [abierto, c, primero]);
  const ir = (n: number) => { setAbierto(n); setSp({ paso: String(n) }, { replace: true }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const p = c?.pasos.find((x) => x.n === (abierto || primero));
  return (
    <div className="ck-page ck-apilado cert-page">
      <header className="ck-header"><div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="badge-check" /></span> Certificación e-CF</h1>
        <p className="ck-sub">El camino para que la DGII te autorice como emisor electrónico, con lo que va listo y lo que falta.</p></div></header>
      {c && c.ambiente !== 'produccion' && <p className="cert-banda" role="note"><Icono n="triangle-alert" /><span><b>Ambiente de {c.ambiente === 'pruebas' ? 'Pruebas' : 'Certificación'} de la DGII.</b> Los
        e-CF se validan, pero no tienen validez fiscal. {c.modo === 'electronico' ? 'Pasa a Producción al terminar la certificación.' : 'La facturación electrónica no está activa: se emite con NCF de papel.'}</span></p>}
      {error && !c ? <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>
        : !c || !p ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <div className="cert-dos"><Pasos c={c} abierto={p.n} abrir={ir} /><Detalle c={c} p={p} ir={ir} recargar={recargar} /></div>}
    </div>
  );
}
