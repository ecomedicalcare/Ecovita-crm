import { BotonEnlace } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';

/**
 * pacs-d3d · el estado del puente con los equipos, arriba de la lista de PACS: si el mini PC dejó de responder, si tiene
 * imágenes atascadas o si hay imágenes del equipo sin asignar. Se revisa cada minuto; sin avisos no ocupa lugar.
 */
const ICONO = { sin_senal: 'plug', atascado: 'triangle-alert', bandeja: 'inbox', nube: 'cloud' } as const;

export function AvisoPuente({ activa }: { activa: boolean }) {
  const { datos } = useConsulta(api.CLAVE_SALUD, api.saludPuente, { mantener: true, cadaMs: 60_000, activa });
  const alertas = datos?.alertas ?? [];
  if (!alertas.length) return null;
  return (
    <div className="grid gap-2 print:hidden">
      {alertas.map((a) => <Aviso key={a.tipo + a.titulo} tono={a.tipo === 'bandeja' ? 'info' : 'aviso'} icono={ICONO[a.tipo]} titulo={a.titulo}
        accion={a.tipo === 'bandeja' ? <BotonEnlace variante="soft" tamano="sm" icono="inbox" href={api.rutas.sinAsignar}>Revisar</BotonEnlace> : undefined}>{a.detalle}</Aviso>)}
    </div>
  );
}
