import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Aviso } from '@/components/ecognia/Bloques';
import { CabeceraPagina, Cargando, Pagina, Vacio, Reintentar } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { Detalle } from './Detalle';
import { Pasos } from './Pasos';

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
    <Pagina>
      <CabeceraPagina icono="badge-check" titulo="Certificación e-CF" sub="El camino para que la DGII te autorice como emisor electrónico, con lo que va listo y lo que falta." />
      {c && c.ambiente !== 'produccion' && <Aviso tono="aviso" titulo={`Ambiente de ${c.ambiente === 'pruebas' ? 'Pruebas' : 'Certificación'} de la DGII`}>
        Los e-CF se validan, pero no tienen validez fiscal. {c.modo === 'electronico' ? 'Pasa a Producción al terminar la certificación.' : 'La facturación electrónica no está activa: se emite con NCF de papel.'}</Aviso>}
      {error && !c ? <Vacio error icono="circle-alert" titulo="No se pudo cargar la certificación" detalle={String(error)} extra={<Reintentar fn={recargar} />} />
        : !c || !p ? <Cargando />
        : <div className="grid items-start gap-4 lg:grid-cols-cert-dos"><Pasos c={c} abierto={p.n} abrir={ir} /><Detalle c={c} p={p} ir={ir} recargar={recargar} /></div>}
    </Pagina>
  );
}
