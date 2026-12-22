import { useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icono } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { Editor } from './Editor';
import { Vista } from './Vista';
import '../ventas.css';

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
    <div className="ck-page vt-page ck-apilado">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n={(d?.tipo ?? tipoNuevo) === 'cotizacion' ? 'file-pen-line' : d?.tipo === 'nota_credito' ? 'undo-2' : 'receipt-text'} /></span> {titulo}</h1>
          <p className="ck-sub">{editar ? 'Elige el cliente, agrega los servicios y revisa el total antes de emitir.' : d?.cliente_nombre}</p></div>
        <div className="ck-actions"><Link className="ck-btn ck-btn--ghost" to="/ventas"><Icono n="arrow-left" /> Ventas</Link></div>
      </header>
      {error && !d ? <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo abrir</div><div className="ck-empty__s">{String(error)}</div></div>
        : id && !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : editar ? <Editor key={d ? `${d.id}-${d.estado}` : `nuevo-${tipoNuevo}`} doc={d ?? undefined} tipo={tipoNuevo} paciente={Number(sp.get('paciente')) || 0}
            item={Number(sp.get('item')) ? { id: Number(sp.get('item')), q: sp.get('q') ?? '' } : undefined} />
            : d && <Vista d={d} recargar={recargar} />}
    </div>
  );
}
