import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BotonEnlace, Vacio } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Aviso } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { PanelHistoria, type PedidoHistoria } from '../historia/PanelHistoria';
import { nombrePac } from '../comun/piezas';
import { Migas } from '../comun/Bloques';
import { Hero } from './Hero';
import { Pasos } from './Pasos';
import { Visor } from './visor/Visor';
import { soltarImagenes } from './visor/imagenes';
import { Referencia } from './Referencia';
import { Control } from './Control';
import { Subida } from './Subida';
import { InformeResumen } from './Informe';
import { MapaResumen } from './MapaResumen';
import { Collages } from './Collages';
import { Actividad, Datos } from './Lado';
import { EnvioHost } from '../envio/host';
import { CriticoEstudio } from './critico/Critico';
import { Adendas } from './Adendas';
import { DelEquipo } from './DelEquipo';

/**
 * Ver estudio (/pacs/:id): migas, cabecera, flujo, visor con comparación (?cmp=), y debajo Referencia + Control del
 * estudio | Cargar imágenes + Collage; informe en resumen; a la derecha, datos y actividad. El nombre del paciente abre su
 * Historia de imágenes. Sin botón «Volver»: lo hacen las migas y el navegador (decisión 4). Al salir se liberan las imágenes.
 */
export default function PaginaEstudio() {
  const id = Number(useParams().id) || 0, [sp] = useSearchParams();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const k = api.claveEstudio(id), { datos: e, error, recargar } = useConsulta(k, () => api.estudio(k), { mantener: true });
  const [ref, setRef] = useState<{ sol: string; ind: string } | null>(null), [hist, setHist] = useState<PedidoHistoria | null>(null), [sel, setSel] = useState<number[]>([]);
  useEffect(() => () => soltarImagenes(), [id]);
  useEffect(() => { setRef(null); }, [id]);
  const cambio = () => { api.refrescar(); void recargar(); };
  if (error) return <div className="ck-page"><Vacio error icono="circle-x" titulo="No se pudo abrir el estudio" detalle={String(error)}
    extra={<BotonEnlace variante="ghost" icono="arrow-left" href={api.rutas.lista}>Ir a la bandeja de PACS</BotonEnlace>} /></div>;
  if (!op || !e) return <div className="ck-page ck-apilado" aria-busy="true"><Skeleton className="h-8 w-48" /><Skeleton className="h-32" /><Skeleton className="h-96" /></div>;
  const p = op.perm, cerrado = ['cancelado', 'entregado'].includes(e.estado), sol = ref?.sol ?? e.solicitante, ind = ref?.ind ?? e.indicacion;
  // pacs-m1 · PAC-2: con el informe firmado, imágenes, collages y lado quedan fijos hasta corregir el informe
  const firmado = e.informe?.estado === 'final', editable = p.editar && !cerrado && !firmado;
  return (
    <div className="ck-page ck-apilado">
      <Migas tramos={[{ t: 'PACS', a: api.rutas.lista, icono: 'monitor' }, { t: e.numero }]} />
      <Hero e={e} op={op} historia={() => setHist({ pid: e.paciente_id, estudioId: e.id, nombre: nombrePac(e.paciente) })} cambio={cambio} />
      <CriticoEstudio e={e} puede={p.editar || p.informar} cambio={cambio} />
      <DelEquipo e={e} puede={p.editar || p.informar} cambio={cambio} />
      <Pasos e={e} puede={p.editar} cambio={cambio} />
      <div className="grid items-start gap-6 rejilla-estudio">
        <div className="grid min-w-0 gap-6">
          {firmado && p.editar && !cerrado && <Aviso tono="info" icono="lock" titulo="Informe firmado">
            Las imágenes, los collages y el lado quedan como se firmaron. Para cambiarlos, corrija el informe: al firmarlo de nuevo se crea una versión con su propio QR.</Aviso>}
          <Visor estudioId={e.id} archivos={e.archivos} puedeEliminar={editable} cmpInicial={Number(sp.get('cmp')) || 0} onEliminada={cambio} />
          {editable ? <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="grid min-w-0 gap-6"><Referencia e={e} bloqueada={e.informe?.estado === 'final'} onCambio={(s, i) => setRef({ sol: s, ind: i })} />
              <Control e={e} archivos={e.archivos} sol={sol} ind={ind} /></div>
            <div className="grid min-w-0 gap-6"><Subida e={e} alTerminar={() => void recargar()} /><Collages e={e} editable cambio={cambio} /></div>
          </div> : <div className={cn('grid items-start gap-6', e.archivos.some((a) => a.es_collage) && 'lg:grid-cols-2')}><Control e={e} archivos={e.archivos} sol={sol} ind={ind} />{e.archivos.some((a) => a.es_collage) && <Collages e={e} editable={false} cambio={cambio} />}</div>}
          <InformeResumen e={e} op={op} />
          <Adendas e={e} op={op} cambio={cambio} />
          <MapaResumen e={e} op={op} />
        </div>
        <aside className="grid min-w-0 gap-6"><Datos e={e} sol={sol} ind={ind} editarLado={editable} cambio={cambio} /><Actividad id={e.id} /></aside>
      </div>
      <EnvioHost />
      <PanelHistoria pedido={hist} op={op} onCerrar={() => setHist(null)} sel={sel} setSel={setSel} />
    </div>
  );
}
