import { hallazgoRelevante, regionMapa, type EstudioPacs, type OpcionesPacs } from '@ecovita/shared';
import { BotonEnlace, fechaHora } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { SeccionPacs } from '../comun/Bloques';
import * as m from '../mapa/api';
import { CobroMapa } from '../mapa/CobroMapa';

/**
 * map-2a · el mapa vascular en la ficha del estudio: aparece si el estudio trae el servicio «Mapeo vascular», si ya
 * tiene mapa, o si es un Doppler y quien mira puede informar (para «Agregar mapeo», pendiente de cobro).
 */
export function MapaResumen({ e, op }: { e: EstudioPacs; op: OpcionesPacs }) {
  const k = m.claveMapa(e.id), { datos: r } = useConsulta(k, () => m.leerMapa(k), { mantener: true });
  const doppler = /doppler|vascular|mapeo/i.test(`${e.tipo} ${e.region}`);
  if (!r || (!r.habilita && !r.mapa && !(doppler && op.perm.informar && e.estado !== 'cancelado'))) return null;
  const mp = r.mapa, relevantes = mp ? mp.datos.hallazgos.filter(hallazgoRelevante).length : 0;
  return (
    <SeccionPacs titulo="Mapa vascular" icono="route"
      extra={<BotonEnlace variante={mp ? 'soft' : 'ghost'} tamano="sm" icono={mp ? 'route' : r.habilita ? 'play' : 'plus'} href={api.rutas.mapa(e.id)}>
        {mp ? 'Abrir el mapa' : r.habilita ? 'Empezar el mapa' : 'Agregar mapeo'}</BotonEnlace>}>
      {mp ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{regionMapa(mp.region)?.t} · {relevantes ? `${relevantes} hallazgo${relevantes === 1 ? '' : 's'}` : 'sin hallazgos marcados'}</span>
          {mp.cobro === 'pendiente' && <CobroMapa cobro={mp.cobro} c={r.cobroMapeo} />}
          {mp.congelado && <Insignia tono="ok" icono="lock">Firmado</Insignia>}
          <small className="text-xs text-muted-foreground">Actualizado el {fechaHora(mp.actualizado)}</small>
        </div>
      ) : <p className="m-0 text-sm text-muted-foreground">{r.habilita ? `El estudio trae «${r.habilita.servicio}».` : 'El estudio no trae el servicio de mapeo: si lo agregas, queda «Por facturar» en Caja.'}</p>}
    </SeccionPacs>
  );
}
