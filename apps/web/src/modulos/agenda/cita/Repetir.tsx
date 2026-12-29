import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Alternar, Boton, Icono } from '@/kit';
import { Campo } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { enviar } from '../api';
import { diaCorto } from '../util';
import type { FormCita } from './estado';
import { Opcional } from './Opcional';

/**
 * ag-1d · «Repetir esta cita» (solo al crear): cada N días o semanas, N veces o hasta una fecha. Cada repetición es su
 * propia cita. «Ver fechas» muestra cuáles están libres; las ocupadas o fuera de horario no se agendan (se avisa al guardar).
 */
export interface Regla {
  cada: number;
  unidad: 'dias' | 'semanas';
  veces: number | null;
  hasta: string | null;
}
type FechaSerie = { fecha: string; ok: boolean; motivo: string };

/** Cómo se lee la regla en el encabezado plegado. */
export function reglaTxt(r: Regla | null) {
  if (!r) return 'No se repite';
  const unidad = r.unidad === 'dias' ? (r.cada === 1 ? 'día' : 'días') : r.cada === 1 ? 'semana' : 'semanas';
  const fin = r.hasta !== null ? (r.hasta ? `hasta ${diaCorto(r.hasta)}` : 'hasta una fecha') : `${r.veces ?? 4} veces`;
  return `Cada ${r.cada === 1 ? '' : `${r.cada} `}${unidad} · ${fin}`;
}

interface Props {
  f: FormCita;
  dur: number;
  recursos: string;
  regla: Regla | null;
  poner: (r: Regla | null) => void;
}

export function Repetir({ f, dur, recursos, regla, poner }: Props) {
  const [fechas, setFechas] = useState<FechaSerie[] | null>(null);
  const [viendo, setViendo] = useState(false);
  const r = regla ?? { cada: 1, unidad: 'semanas' as const, veces: 4, hasta: null };
  const set = (c: Partial<Regla>) => {
    setFechas(null);
    poner({ ...r, ...c });
  };
  const ver = async () => {
    setViendo(true);
    try {
      const res = await enviar<{ fechas: FechaSerie[] }>('serie_previa', {
        fecha: f.fecha,
        hora: f.hora,
        medico_id: f.medico_id,
        duracion: dur,
        recursos,
        repetir: r,
      });
      setFechas(res.fechas);
    } catch (e) {
      setFechas([]);
      console.warn(e);
    } finally {
      setViendo(false);
    }
  };
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Number(v) || min));
  return (
    <div className="flex flex-col gap-4">
      <Opcional
        etiqueta="Repetir esta cita"
        marcado={!!regla}
        onCambiar={(on) => {
          setFechas(null);
          poner(on ? r : null);
        }}
      />
      {regla && (
        <div className="flex flex-wrap items-end gap-4">
          <Campo
            etiqueta="Cada"
            className="w-20"
            type="number"
            min={1}
            max={12}
            value={r.cada}
            onChange={(e) => set({ cada: num(e.target.value, 1, 12) })}
          />
          <Alternar
            etiqueta="Unidad"
            valor={r.unidad}
            onCambiar={(v) => set({ unidad: v as Regla['unidad'] })}
            opciones={[
              { valor: 'dias', etiqueta: r.cada === 1 ? 'Día' : 'Días' },
              { valor: 'semanas', etiqueta: r.cada === 1 ? 'Semana' : 'Semanas' },
            ]}
          />
          <Alternar
            etiqueta="Termina"
            valor={r.hasta !== null ? 'hasta' : 'veces'}
            onCambiar={(v) => set(v === 'hasta' ? { veces: null, hasta: f.fecha || '' } : { veces: 4, hasta: null })}
            opciones={[
              { valor: 'veces', etiqueta: 'Tras N veces' },
              { valor: 'hasta', etiqueta: 'En una fecha' },
            ]}
          />
          {r.hasta !== null ? (
            <Fecha
              etiqueta="Hasta"
              className="w-44"
              min={f.fecha}
              valor={r.hasta}
              onCambiar={(v) => set({ hasta: v })}
            />
          ) : (
            <Campo
              etiqueta="Veces (con esta)"
              className="w-28"
              type="number"
              min={2}
              max={52}
              value={r.veces ?? 4}
              onChange={(e) => set({ veces: num(e.target.value, 2, 52) })}
            />
          )}
          <Boton
            tamano="sm"
            icono="calendar-days"
            ocupado={viendo}
            disabled={!f.fecha || !f.hora}
            onClick={() => void ver()}
          >
            Ver fechas
          </Boton>
        </div>
      )}
      {regla && fechas && (
        <div className="flex flex-wrap gap-2" role="list" aria-label="Repeticiones">
          {!fechas.length && <span className="text-xs text-muted-foreground">No hay repeticiones con esa regla.</span>}
          {fechas.map((x) => (
            <span
              key={x.fecha}
              role="listitem"
              title={x.motivo}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold wrap-anywhere',
                x.ok ? 'bg-ok/10 text-ok-texto' : 'bg-aviso/12 text-aviso-texto',
              )}
            >
              <Icono n={x.ok ? 'circle-check' : 'triangle-alert'} className="size-3.5 flex-none" />
              {diaCorto(x.fecha)}
              {x.ok ? '' : ` · ${x.motivo}`}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
