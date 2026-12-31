import { REGIONES_MAPA, SISTEMAS_VASCULARES, NOMBRE_SISTEMA, type RegionMapa, type SistemaVascular } from '@ecovita/shared';
import { Icono, Seleccion } from '@/kit';
import type { FormItem, PonerForm } from './estado';

/**
 * map-1 / map-6 (decisiones de Carlos del 31-dic-2026): el estudio vascular del servicio. Un Doppler dice su región y su
 * sistema; un mapeo también, y así se pega al Doppler de la misma región y sistema en la cita y la factura. Su mapa se
 * abre solo en el estudio de ese Doppler y sale en su informe. El mapeo no crea su propia cita: va junto al Doppler.
 */
type Tipo = 'no' | 'doppler' | 'mapeo';
const TIPOS = [{ valor: 'no', etiqueta: 'No es vascular' }, { valor: 'doppler', etiqueta: 'Doppler (el estudio)' }, { valor: 'mapeo', etiqueta: 'Mapeo (va con su Doppler)' }];
const REGIONES = REGIONES_MAPA.map((r) => ({ valor: r.k, etiqueta: r.t }));
const SISTEMAS = SISTEMAS_VASCULARES.map((k) => ({ valor: k, etiqueta: NOMBRE_SISTEMA[k][0]!.toUpperCase() + NOMBRE_SISTEMA[k].slice(1) }));

export function SeccionMapeo({ f, poner }: { f: FormItem; poner: PonerForm }) {
  const tipo: Tipo = f.mapeo_region ? 'mapeo' : f.vascular_region ? 'doppler' : 'no';
  const region = f.mapeo_region || f.vascular_region || 'mi';
  const cambiarTipo = (v: string) => {
    if (v === 'no') poner({ mapeo_region: '', vascular_region: '', vascular_sistema: '' });
    else if (v === 'doppler') poner({ mapeo_region: '', vascular_region: region, vascular_sistema: f.vascular_sistema || 'venoso' });
    else poner({ mapeo_region: region, vascular_region: '', vascular_sistema: f.vascular_sistema || 'venoso', requiere_cita: false });
  };
  const cambiarRegion = (v: string) => poner(tipo === 'mapeo' ? { mapeo_region: v as RegionMapa } : { vascular_region: v as RegionMapa });
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Seleccion etiqueta="Es un estudio vascular" opciones={TIPOS} valor={tipo} onCambiar={cambiarTipo}
        ayuda="El mapeo habilita la pestaña «Mapa vascular» en el estudio del Doppler que acompaña." />
      {tipo !== 'no' && <>
        <Seleccion etiqueta="Región" opciones={REGIONES} valor={region} onCambiar={cambiarRegion} />
        <Seleccion etiqueta="Sistema" opciones={SISTEMAS} valor={f.vascular_sistema || 'venoso'} onCambiar={(v) => poner({ vascular_sistema: v as SistemaVascular })} />
      </>}
      {tipo === 'mapeo' && (
        <p className="m-0 flex items-start gap-2 text-xs text-muted-foreground sm:col-span-3 [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none">
          <Icono n="info" />Se cobra junto al Doppler de la misma región y sistema: no crea su propia cita y no se factura sin él.</p>
      )}
    </div>
  );
}
