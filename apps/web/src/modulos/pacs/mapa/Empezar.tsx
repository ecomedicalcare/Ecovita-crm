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
 * dibujan las regiones que tienen figura (miembros inferiores, cuello, miembros superiores y abdomen).
 */
const SISTEMAS: Record<string, SistemaVaso[]> = { ambos: ['venoso', 'arterial'], venoso: ['venoso'], arterial: ['arterial'] };
const DISPONIBLES = REGIONES_MAPA.filter((r) => FIGURAS[r.k]);
/** En el cuello casi siempre se explora lo arterial (carótidas y vertebrales); las yugulares se agregan si hace falta. */
const SIS_INICIAL: Partial<Record<RegionMapa, string>> = { cuello: 'arterial' };
const ORDEN: Partial<Record<RegionMapa, string>> = { mi: 'Venoso primero, después arterial.', cuello: 'Carótidas, grosor íntima-media, vertebrales y después yugulares.',
  ms: 'Venoso profundo, superficial y arterial; con el mapeo para fístula, al final la etapa «Fístula».',
  abdomen: 'Aorta y ramas, renales, ilíacas y diámetros; después portal y hepáticas, cava y renales, y pélvico.' };

export function Empezar({ estudioId, r, puede, listo }: { estudioId: number; r: RespMapaPacs; puede: boolean; listo: () => void }) {
  const hab = r.habilita;
  const [elegida, setElegida] = useState<RegionMapa>('mi'), region = hab?.region ?? elegida;
  /** map-6: el mapeo cobrado dice qué se explora (venoso, arterial o ambos); entonces no se elige. */
  const fijos = hab?.sistemas ?? null, fijo = fijos ? (fijos.length > 1 ? 'ambos' : fijos[0]!) : null;
  const [sis, setSis] = useState(fijo ?? SIS_INICIAL[region] ?? 'ambos'), [ocupado, setOcupado] = useState(false);
  /** map-4: el mapeo para fístula empieza marcado si el servicio de la orden lo dice. */
  const [fav, setFav] = useState(/f[ií]stula/i.test(hab?.servicio ?? '') ? 'si' : 'no');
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
      const x = await m.crearMapa(estudioId, { region, sistemas: SISTEMAS[sis] ?? ['venoso', 'arterial'], sinOrden: !hab, fistula: region === 'ms' && fav === 'si' });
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
            {fijo ? <p className="m-0 text-sm">{fijo === 'ambos' ? 'Venoso y arterial' : fijo === 'venoso' ? 'Solo venoso' : 'Solo arterial'}, como el mapeo cobrado.</p>
              : <Alternar etiqueta="Sistemas del mapa" valor={sis} onCambiar={setSis}
                opciones={[{ valor: 'ambos', etiqueta: 'Venoso y arterial' }, { valor: 'venoso', etiqueta: 'Solo venoso' }, { valor: 'arterial', etiqueta: 'Solo arterial' }]} />}
            <small className="text-xs text-muted-foreground">Las etapas de lo que no explores se saltan. {ORDEN[region]}</small>
          </div>
          {region === 'ms' && (
            <div className="grid gap-2">
              <span className="text-sm font-semibold">Mapeo para fístula de hemodiálisis</span>
              <Alternar etiqueta="Mapeo para fístula" valor={fav} onCambiar={(v) => { setFav(v); if (v === 'si' && !fijo) setSis('ambos'); }}
                opciones={[{ valor: 'no', etiqueta: 'No' }, { valor: 'si', etiqueta: 'Sí' }]} />
              <small className="text-xs text-muted-foreground">Agrega por lado los diámetros y la profundidad de cefálica, basílica, radial y braquial (KDOQI 2019).</small>
            </div>
          )}
          {puede ? <div><Boton variante={hab ? 'primary' : 'soft'} icono={hab ? 'play' : 'plus'} ocupado={ocupado} onClick={() => void empezar()}>{hab ? 'Empezar el mapa' : 'Agregar mapeo'}</Boton></div>
            : <p className="m-0 text-sm text-muted-foreground">Solo quien puede informar estudios empieza el mapa.</p>}
        </>
      ) : <p className="m-0 text-sm text-muted-foreground">El mapa de {regionMapa(region)?.t.toLowerCase()} todavía no tiene dibujo.</p>}
    </SeccionPacs>
  );
}
