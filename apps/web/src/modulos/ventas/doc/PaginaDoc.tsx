import { Suspense, lazy, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BotonEnlace, CabeceraPagina, Cargando, Pagina, Tarjeta } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import '@/estilos/modulos-propios.css';

// Parte B · M4: el editor y la vista se cargan por separado (cada documento usa uno solo)
const Editor = lazy(() => import('./Editor').then((x) => ({ default: x.Editor })));
const Vista = lazy(() => import('./Vista').then((x) => ({ default: x.Vista })));

/** /ventas/nueva (?tipo=cotizacion) y /ventas/:id: el borrador (o la cotización con ?editar=1) se edita; lo emitido se ve. */
export default function PaginaDoc() {
  // fin-14c: la URL lleva el id público (UUID); un enlace viejo con el número se cambia por el UUID al abrir
  const { id: p = '' } = useParams(), [sp] = useSearchParams(), ir = useNavigate(), id = /^[0-9a-f-]{36}$/i.test(p) || /^\d+$/.test(p) ? p : '';
  const { datos: d, error, recargar } = useConsulta(id ? api.claveDoc(id) : '', () => (id ? api.doc(id) : Promise.resolve(null)));
  useEffect(() => { if (d?.publicId && id && id !== d.publicId) ir(`/ventas/${d.publicId}${sp.size ? `?${sp}` : ''}`, { replace: true }); }, [d?.publicId, id, ir, sp]);
  const tipoNuevo = sp.get('tipo') === 'cotizacion' ? 'cotizacion' : 'factura';
  const editar = !id || (d && (d.estado === 'borrador' || (d.tipo === 'cotizacion' && d.estado === 'emitida' && sp.get('editar') === '1')));
  const titulo = !id ? (tipoNuevo === 'cotizacion' ? 'Nueva cotización' : 'Nueva factura') : d ? (d.estado === 'borrador' ? 'Factura en borrador' : `${d.tipo === 'cotizacion' ? 'Cotización' : d.tipo === 'nota_credito' ? 'Nota de crédito' : 'Factura'} ${d.numero}`) : 'Documento';
  return (
    <Pagina>
      <CabeceraPagina icono={(d?.tipo ?? tipoNuevo) === 'cotizacion' ? 'file-pen-line' : d?.tipo === 'nota_credito' ? 'undo-2' : 'receipt-text'} titulo={titulo}
        sub={editar ? 'Elige el cliente, agrega los servicios y revisa el total antes de emitir.' : d?.cliente_nombre}
        acciones={<BotonEnlace href="/ventas" icono="arrow-left">Ventas</BotonEnlace>} />
      <Suspense fallback={<Cargando />}>
      {error && !d ? <Tarjeta><Vacio caso="error" titulo="No se pudo abrir el documento" detalle={String(error)} onReintentar={recargar} /></Tarjeta>
        : id && !d ? <Cargando />
          : editar ? <Editor key={d ? `${d.id}-${d.estado}` : `nuevo-${tipoNuevo}`} doc={d ?? undefined} tipo={tipoNuevo} paciente={Number(sp.get('paciente')) || 0}
            item={Number(sp.get('item')) ? { id: Number(sp.get('item')), q: sp.get('q') ?? '' } : undefined} />
            : d && <Vista d={d} recargar={recargar} />}
      </Suspense>
    </Pagina>
  );
}
