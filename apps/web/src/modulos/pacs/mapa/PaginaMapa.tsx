import { regionMapa } from '@ecovita/shared';
import { useParams } from 'react-router-dom';
import { BotonEnlace, Vacio } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Insignia } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { Migas } from '../comun/Bloques';
import { nombrePac } from '../comun/piezas';
import * as m from './api';
import { Empezar } from './Empezar';
import { Recorrido } from './Recorrido';

/**
 * map-2a · /pacs/:id/mapa: el mapa vascular del estudio (plan-informe-pacs §5, maqueta map-0). Cabecera con la región,
 * los sistemas y el cobro; debajo el recorrido por etapas y el dibujo, o «Empezar el mapa» si todavía no tiene.
 */
export default function PaginaMapa() {
  const id = Number(useParams().id) || 0;
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const ke = api.claveEstudio(id), { datos: e, error: errE } = useConsulta(ke, () => api.estudio(ke), { mantener: true });
  const km = m.claveMapa(id), { datos: r, error: errM, recargar } = useConsulta(km, () => m.leerMapa(km), { mantener: true });
  const error = errE ?? errM;
  if (error) return <div className="ck-page"><Vacio error icono="circle-x" titulo="No se pudo abrir el mapa" detalle={String(error)}
    extra={<BotonEnlace variante="ghost" icono="arrow-left" href={api.rutas.ver(id)}>Volver al estudio</BotonEnlace>} /></div>;
  if (!op || !e || !r) return <div className="ck-page ck-apilado" aria-busy="true"><Skeleton className="h-8 w-48" /><Skeleton className="h-24" /><Skeleton className="h-96" /></div>;
  const mapa = r.mapa, cerrado = ['cancelado', 'entregado'].includes(e.estado);
  const editable = !!mapa && op.perm.informar && !cerrado && !mapa.congelado;
  return (
    <div className="ck-page ck-apilado">
      <Migas tramos={[{ t: 'PACS', a: api.rutas.lista, icono: 'monitor' }, { t: e.numero, a: api.rutas.ver(id) }, { t: 'Mapa vascular' }]} />
      <header className="flex flex-wrap items-start gap-4">
        <div className="grid min-w-0 flex-1 gap-1">
          <h1 className="m-0 text-xl font-semibold break-words">Mapa vascular{mapa ? ` · ${regionMapa(mapa.region)?.t}` : ''}</h1>
          <p className="m-0 text-sm text-muted-foreground break-words">{nombrePac(e.paciente)} · {e.tipo} · {e.numero}</p>
          {mapa && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Insignia>{mapa.datos.sistemas.length === 2 ? 'Venoso y arterial' : mapa.datos.sistemas[0] === 'venoso' ? 'Solo venoso' : 'Solo arterial'}</Insignia>
              {mapa.cobro === 'pendiente' ? <Insignia tono="aviso" icono="receipt">Pendiente de cobro</Insignia> : <Insignia tono="ok" icono="receipt">En la orden</Insignia>}
              {mapa.version > 1 && <Insignia tono="info">Versión {mapa.version}</Insignia>}
              {mapa.congelado && <Insignia tono="ok" icono="lock">Firmado con el informe</Insignia>}
            </div>
          )}
        </div>
        <BotonEnlace variante="ghost" icono="clipboard-list" href={api.rutas.informe(id)}>Abrir el informe</BotonEnlace>
      </header>
      {mapa ? <Recorrido key={`${mapa.id}-${mapa.version}`} estudioId={id} mapa={mapa} editable={editable} r={r} puedeCorregir={op.perm.informar && !cerrado} recargar={() => void recargar()} />
        : <Empezar estudioId={id} r={r} puede={op.perm.informar && !cerrado} listo={() => void recargar()} />}
    </div>
  );
}
