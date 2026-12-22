import { REGIONES_MAPA, regionMapa, type RegionMapa, type RespMapaPacs, type SistemaVaso } from '@ecovita/shared';
import { useState } from 'react';
import { Alternar, Boton, confirmar, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { SeccionPacs } from '../comun/Bloques';
import * as m from './api';
import { FIGURAS } from './figuras';

/**
 * map-2a/map-3 · el estudio todavía no tiene mapa. Con el servicio «Mapeo vascular» en la orden o la factura se empieza
 * directo en su región; sin él, se elige la región y «Agregar mapeo» pide confirmar y queda «Por facturar» (D3). Se
 * dibujan las regiones que tienen figura (miembros inferiores y cuello); las demás llegan en map-4 y map-5.
 */
const SISTEMAS: Record<string, SistemaVaso[]> = { ambos: ['venoso', 'arterial'], venoso: ['venoso'], arterial: ['arterial'] };
const DISPONIBLES = REGIONES_MAPA.filter((r) => FIGURAS[r.k]);
/** En el cuello casi siempre se explora lo arterial (carótidas y vertebrales); las yugulares se agregan si hace falta. */
const SIS_INICIAL: Partial<Record<RegionMapa, string>> = { cuello: 'arterial' };
const ORDEN: Partial<Record<RegionMapa, string>> = { mi: 'Venoso primero, después arterial.', cuello: 'Carótidas, grosor íntima-media, vertebrales y después yugulares.' };

export function Empezar({ estudioId, r, puede, listo }: { estudioId: number; r: RespMapaPacs; puede: boolean; listo: () => void }) {
  const hab = r.habilita;
  const [elegida, setElegida] = useState<RegionMapa>('mi'), region = hab?.region ?? elegida;
  const [sis, setSis] = useState(SIS_INICIAL[region] ?? 'ambos'), [ocupado, setOcupado] = useState(false);
  const disponible = !!FIGURAS[region];
  const cambiarRegion = (v: string) => { setElegida(v as RegionMapa); setSis(SIS_INICIAL[v as RegionMapa] ?? 'ambos'); };
  const empezar = async () => {
    if (!hab) {
      const c = await confirmar({ title: '¿Agregar el mapeo vascular?', icon: 'question', confirmButtonText: 'Agregar mapeo',
        text: `Este estudio no trae el servicio «Mapeo vascular» en su orden ni en su factura. Se agrega el de ${regionMapa(region)?.t.toLowerCase()} y queda «Por facturar» en Caja: el informe se puede firmar, pero no se entrega al paciente hasta cobrarlo.` });
      if (!c.isConfirmed) return;
    }
    setOcupado(true);
    try {
      const x = await m.crearMapa(estudioId, { region, sistemas: SISTEMAS[sis] ?? ['venoso', 'arterial'], sinOrden: !hab });
      toast('ok', x.msg);
      listo();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <SeccionPacs titulo="Empezar el mapa vascular" icono="route">
      {hab ? <p className="m-0 text-sm">El estudio trae el servicio <b>{hab.servicio}</b> en su {hab.origen}. Región: {regionMapa(region)?.t}.</p>
        : <Aviso tono="aviso" icono="receipt" titulo="Sin el servicio en la orden">Si lo agregas, queda «Por facturar» en Caja y el informe no se entrega hasta cobrarlo.</Aviso>}
      {!hab && (
        <div className="grid gap-2">
          <span className="text-sm font-semibold">Región</span>
          <Alternar etiqueta="Región del mapa" valor={elegida} onCambiar={cambiarRegion} opciones={DISPONIBLES.map((x) => ({ valor: x.k, etiqueta: x.t }))} />
        </div>
      )}
      {disponible ? (
        <>
          <div className="grid gap-2">
            <span className="text-sm font-semibold">Qué vas a explorar</span>
            <Alternar etiqueta="Sistemas del mapa" valor={sis} onCambiar={setSis}
              opciones={[{ valor: 'ambos', etiqueta: 'Venoso y arterial' }, { valor: 'venoso', etiqueta: 'Solo venoso' }, { valor: 'arterial', etiqueta: 'Solo arterial' }]} />
            <small className="text-xs text-muted-foreground">Las etapas de lo que no explores se saltan. {ORDEN[region]}</small>
          </div>
          {puede ? <div><Boton variante={hab ? 'primary' : 'soft'} icono={hab ? 'play' : 'plus'} ocupado={ocupado} onClick={() => void empezar()}>{hab ? 'Empezar el mapa' : 'Agregar mapeo'}</Boton></div>
            : <p className="m-0 text-sm text-muted-foreground">Solo quien puede informar estudios empieza el mapa.</p>}
        </>
      ) : <p className="m-0 text-sm text-muted-foreground">El mapa de {regionMapa(region)?.t.toLowerCase()} llega en una próxima ronda. Ya están miembros inferiores y cuello.</p>}
    </SeccionPacs>
  );
}
