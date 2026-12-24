import { useEffect, useState } from 'react';
import { configPoncheSchema, type ConfigPonche } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Icono, toast, Apilado, useErrores } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';

import { APOYO, BLOQUE, CAMPOS, TITULO } from '../clases';
import { CLAVE_HORARIOS, guardarReglas, horarios } from './api';

/**
 * Reglas del ponche en Parámetros (pon-1, D2, D10 y D11): tolerancia, horario nocturno y recargos. Todo es configurable
 * porque la ley está por confirmar en el texto oficial (docs/propuesta-ponche.md §4). Las usa el cierre de la asistencia (pon-4a).
 */
type Clave = Exclude<keyof ConfigPonche, 'descontar_tardanzas'>;
const CAMPOS_REGLAS: { k: Clave; etiqueta: string; tipo: 'time' | 'number'; ayuda?: string }[] = [
  { k: 'tolerancia_min', etiqueta: 'Tolerancia de entrada (minutos)', tipo: 'number' },
  { k: 'nocturno_desde', etiqueta: 'Horario nocturno desde', tipo: 'time', ayuda: 'CT art. 149 (por confirmar)' },
  { k: 'nocturno_hasta', etiqueta: 'Horario nocturno hasta', tipo: 'time' },
  { k: 'recargo_nocturno', etiqueta: 'Recargo nocturno (%)', tipo: 'number', ayuda: 'CT art. 204' },
  { k: 'horas_semana', etiqueta: 'Jornada semanal (horas)', tipo: 'number', ayuda: 'CT art. 147' },
  { k: 'recargo_extra1', etiqueta: 'Horas extra, primer tramo (%)', tipo: 'number', ayuda: 'CT art. 203' },
  { k: 'horas_tramo1', etiqueta: 'El segundo tramo empieza pasada la hora', tipo: 'number' },
  { k: 'recargo_extra2', etiqueta: 'Horas extra, segundo tramo (%)', tipo: 'number' },
  { k: 'tope_trimestre', etiqueta: 'Aviso al llegar a (horas extra por trimestre)', tipo: 'number' },
  { k: 'recargo_feriado', etiqueta: 'Recargo por feriado trabajado (%)', tipo: 'number', ayuda: 'CT art. 205' },
  { k: 'rebote_min', etiqueta: 'Marcas repetidas del reloj (minutos)', tipo: 'number', ayuda: 'Dos marcas seguidas en menos de esto cuentan como una' },
];

export function ReglasPonche() {
  const { datos: d } = useConsulta(CLAVE_HORARIOS, horarios);
  const [f, setF] = useState<Record<Clave, string> | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [descontar, setDescontar] = useState(false);
  const e = useErrores();
  useEffect(() => { if (d) setDescontar(d.config.descontar_tardanzas); }, [d]);
  useEffect(() => { if (d) setF(Object.fromEntries(Object.entries(d.config).map(([k, v]) => [k, String(v)])) as Record<Clave, string>); }, [d]);
  if (!d || !f) return null;
  const guardar = async () => {
    if (ocupado) return;
    // BTN-003: un campo vacío no se guarda como 0
    const vacio = CAMPOS_REGLAS.find(({ k }) => !f[k]?.trim());
    if (vacio) { toast('error', `Completa «${vacio.etiqueta}».`); return; }
    const datos = { ...Object.fromEntries(CAMPOS_REGLAS.map(({ k, tipo }) => [k, tipo === 'time' ? f[k] : Number(f[k])])), descontar_tardanzas: descontar };
    const d = e.validar(configPoncheSchema.safeParse(datos));
    if (!d) return;
    setOcupado(true);
    try { toast('ok', (await guardarReglas(d)).mensaje); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <section className={cn(BLOQUE, 'gap-6')} aria-label="Reglas del ponche">
      <div className="flex flex-col gap-2"><h2 className={TITULO}><Icono n="timer" /> Reglas del ponche</h2>
      <p className={APOYO}>Según el Código de Trabajo; los artículos están por confirmar en el texto oficial, por eso cada valor se puede ajustar.</p></div>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <fieldset disabled={!d.editar} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0"><div className={CAMPOS}>
          {CAMPOS_REGLAS.map(({ k, etiqueta, tipo, ayuda }) => <CampoControl key={k} etiqueta={etiqueta} ayuda={ayuda}>
            <Campo claseEntrada="tabular-nums" type={tipo} inputMode={tipo === 'number' ? 'decimal' : undefined} min={0} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></CampoControl>)}
        </div>
        <Casilla etiqueta="Descontar tardanzas" checked={descontar} onCheckedChange={(v) => setDescontar(v === true)}
          ayuda="Apagado, la tardanza solo se registra y se avisa. Encendido, el cierre propone el descuento (salario diario ÷ 8 por hora), pendiente de aprobación." />
        </fieldset>
        {d.editar && <Boton variante="primary" icono="save" ocupado={ocupado} className="self-start" onClick={() => void guardar()}>Guardar reglas</Boton>}
      </Apilado>
    </section>
  );
}
