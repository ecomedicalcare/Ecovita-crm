import { BotonEnlace, CampoNumero, Icono } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from './useSeccion';
import { CAMPOS as REJILLA } from '../clases';

/**
 * Mi empresa › Metas del panel (Dashboard dash-6, decisión 8 de Carlos): la meta de cada indicador. 0 = sin meta.
 * En el panel principal salen como línea punteada en la gráfica y como bullet chart en el pulso, y la burbuja dice
 * cuánto falta. Son cifras de la clínica, nunca fijas en el código.
 */
const CAMPOS: [string, string, string, string, number, string][] = [
  ['dash_meta_citas_dia', 'Citas por día', 'calendar-days', 'citas', 1, 'La línea de meta de la gráfica de citas (vista por día).'],
  ['dash_meta_inasistencia', 'Inasistencia máxima', 'user-x', '%', 1, 'Canceladas y no asistió sobre el total. Las guías sugieren 5 % o menos.'],
  ['dash_meta_ingreso_mes', 'Ingreso del mes', 'coins', 'RD$', 1000, 'Lo cobrado en el mes (Agenda, Ventas y POS).'],
  ['dash_meta_ocupacion', 'Ocupación de la agenda', 'gauge', '%', 1, 'Horas con citas sobre las horas disponibles (cuando se mida, dash-6).'],
  ['dash_meta_informe_horas', 'Tiempo de informe de PACS', 'timer', 'horas', 1, 'Del estudio realizado al informe firmado.'],
];

export function Metas() {
  const s = useSeccion('metas');
  return (
    <MarcoSeccion s={s} titulo="metas del panel">{() => (
      <Tarjeta id="cfgMetas" icono="target" tinte="indigo" titulo="Metas de los indicadores" desc="0 = sin meta. Se ven en el panel principal de cada usuario según sus permisos"
        extra={<BotonEnlace variante="ghost" tamano="sm" icono="layout-dashboard" href="/">Abrir el panel</BotonEnlace>}>
        <div className={REJILLA}>
          {CAMPOS.map(([k, t, ico, suf, , hint]) => (
            <CampoNumero key={k} etiqueta={<><Icono n={ico} /> {t}</>} unidad={suf} min={0} ayuda={hint} valor={s.b<number>(k)}
              onCambiar={(v) => s.poner(k, Math.max(0, Math.round(Number(v)) || 0))} />
          ))}
        </div>
      </Tarjeta>
    )}</MarcoSeccion>
  );
}
