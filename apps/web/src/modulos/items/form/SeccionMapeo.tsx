import { REGIONES_MAPA } from '@ecovita/shared';
import { Icono, Seleccion } from '@/kit';
import type { FormItem, PonerForm } from './estado';

/**
 * map-1 (plan-pacs-completo §C1, D4): el servicio «Mapeo vascular». Cuando la orden o la factura de un estudio de PACS
 * trae un ítem con región, se habilita la pestaña «Mapa vascular» de ese estudio. Un ítem por tipo de Doppler, con su
 * precio. No crea su propia cita: va junto al estudio.
 */
const NINGUNO = 'no';
const OPCIONES = [{ valor: NINGUNO, etiqueta: 'No: es un servicio normal' }, ...REGIONES_MAPA.map((r) => ({ valor: r.k, etiqueta: `Sí: mapa de ${r.t.toLowerCase()}` }))];

export function SeccionMapeo({ f, poner }: { f: FormItem; poner: PonerForm }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Seleccion etiqueta="Es un mapeo vascular" opciones={OPCIONES} valor={f.mapeo_region || NINGUNO}
        onCambiar={(v) => poner(v === NINGUNO ? { mapeo_region: '' } : { mapeo_region: v as FormItem['mapeo_region'], requiere_cita: false })}
        ayuda="Habilita la pestaña «Mapa vascular» en el estudio de PACS cuya orden o factura lo trae." />
      {f.mapeo_region && (
        <p className="m-0 flex items-start gap-2 self-center text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none">
          <Icono n="info" />Se cobra junto al estudio Doppler: no crea su propia cita.</p>
      )}
    </div>
  );
}
