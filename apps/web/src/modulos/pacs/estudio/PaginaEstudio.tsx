import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Boton, Icono } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { PanelHistoria, type PedidoHistoria } from '../historia/PanelHistoria';
import { nombrePac } from '../comun/piezas';
import { Hero } from './Hero';
import { Pasos } from './Pasos';
import { Visor } from './visor/Visor';
import { soltarImagenes } from './visor/imagenes';
import { Referencia } from './Referencia';
import { Control } from './Control';
import { Subida } from './Subida';
import { InformeResumen } from './Informe';
import { Collages } from './Collages';
import { Actividad, Datos } from './Lado';
import '../pacs.css';
import './estudio.css';
import { EnvioHost } from '../envio/host';

/**
 * Ver estudio (pacs.php?modo=ver&id=N → /pacs/:id): encabezado, flujo, visor con comparación (?cmp=), y debajo
 * Referencia + Control del estudio | Cargar imágenes + Collage; informe en resumen; a la derecha, datos y actividad.
 * El nombre del paciente abre su Historia de imágenes. Al salir se liberan las imágenes del navegador.
 */
export default function PaginaEstudio() {
  const id = Number(useParams().id) || 0, [sp] = useSearchParams();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const k = api.claveEstudio(id), { datos: e, error, recargar } = useConsulta(k, () => api.estudio(k), { mantener: true });
  const [ref, setRef] = useState<{ sol: string; ind: string } | null>(null), [hist, setHist] = useState<PedidoHistoria | null>(null), [sel, setSel] = useState<number[]>([]);
  useEffect(() => () => soltarImagenes(), [id]);
  useEffect(() => { setRef(null); }, [id]);
  const cambio = () => { api.refrescar(); void recargar(); };
  if (error) return <div className="ck-page"><div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div>
    <div className="ck-empty__t">No se pudo abrir el estudio</div><div className="ck-empty__s">{String(error)}</div><Link className="ck-btn ck-btn--ghost" to={api.rutas.lista}>Volver a PACS</Link></div></div>;
  if (!op || !e) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const p = op.perm, cerrado = ['cancelado', 'entregado'].includes(e.estado), sol = ref?.sol ?? e.solicitante, ind = ref?.ind ?? e.indicacion;
  // pacs-m1 · PAC-2: con el informe firmado, imágenes, collages y lado quedan fijos hasta corregir el informe
  const firmado = e.informe?.estado === 'final', editable = p.editar && !cerrado && !firmado;
  return (
    <div className="ck-page ck-apilado px-page px-verpage">
      <nav className="px-crumb" aria-label="Ruta"><Link to={api.rutas.lista}><Icono n="monitor" /> PACS</Link><Icono n="chevron-right" /><span>{e.numero}</span></nav>
      <Hero e={e} op={op} historia={() => setHist({ pid: e.paciente_id, estudioId: e.id, nombre: nombrePac(e.paciente) })} cambio={cambio} />
      <Pasos e={e} puede={p.editar} cambio={cambio} />
      <div className="px-ver">
        <div className="px-ver__main ck-apilado">
          {firmado && p.editar && !cerrado && <Aviso tono="info" icono="lock" titulo="Informe firmado">
            Las imágenes, los collages y el lado quedan como se firmaron. Para cambiarlos, corrija el informe: al firmarlo de nuevo se crea una versión con su propio QR.</Aviso>}
          <Visor estudioId={e.id} archivos={e.archivos} puedeEliminar={editable} cmpInicial={Number(sp.get('cmp')) || 0} onEliminada={cambio} />
          {editable ? <div className="px-two">
            <div className="ck-apilado"><Referencia e={e} bloqueada={e.informe?.estado === 'final'} onCambio={(s, i) => setRef({ sol: s, ind: i })} />
              <Control e={e} archivos={e.archivos} sol={sol} ind={ind} /></div>
            <div className="ck-apilado"><Subida e={e} alTerminar={() => void recargar()} /><Collages e={e} editable cambio={cambio} /></div>
          </div> : <div className="px-two"><Control e={e} archivos={e.archivos} sol={sol} ind={ind} />{e.archivos.some((a) => a.es_collage) && <Collages e={e} editable={false} cambio={cambio} />}</div>}
          <InformeResumen e={e} op={op} />
        </div>
        <aside className="px-ver__side ck-apilado"><Datos e={e} sol={sol} ind={ind} editarLado={editable} cambio={cambio} /><Actividad id={e.id} />
          <Boton variante="ghost" icono="arrow-left" onClick={() => history.back()}>Volver</Boton></aside>
      </div>
      <EnvioHost />
      <PanelHistoria pedido={hist} op={op} onCerrar={() => setHist(null)} sel={sel} setSel={setSel} />
    </div>
  );
}
