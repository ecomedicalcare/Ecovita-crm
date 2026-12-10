import { useEffect, useState } from 'react';
import { cubreTarifa, type OpcionesAgenda } from '@ecovita/shared';
import { Seleccion, Campo } from '@/components/ecognia/Campos';
import { Aviso } from '@/components/ecognia/Bloques';
import { coberturaArs, seguros } from '../api';
import { dinero } from '../util';
import { cobertura, neto, pagaPaciente, type FormCita, type Poner } from './estado';

/**
 * Seguro (ARS) de la cita · fin-9a (docs/plan-seguros-ars.md): la ARS, el afiliado, el plan, la autorización y lo que cubre de
 * cada estudio. Al elegir un paciente con seguro se llena solo con su seguro principal. El paciente paga solo la diferencia;
 * lo de la ARS se le reclama cuando la cita se completa. Va dentro de «Más opciones» (Opciones.tsx).
 */
export function useSeguroAuto(f: FormCita, poner: Poner) {
  useEffect(() => {
    if (!f.paciente_id || f.ars_id) return;
    let vivo = true;
    void seguros(f.paciente_id)
      .then((l) => {
        const s = l[0];
        if (vivo && s && !f.ars_id) {
          poner('ars_id', s.ars_id);
          poner('ars_afiliado', s.afiliado);
          poner('ars_plan', s.plan ?? '');
        }
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [f.paciente_id]); // eslint-disable-line react-hooks/exhaustive-deps
  // fin-9b: con la ARS y los estudios elegidos, la cobertura se llena sola con su tarifario (solo donde está vacía);
  // fin-9e: con la tarifa del plan del afiliado si la tiene
  const [pide, setPide] = useState<string[]>([]);
  const items = f.estudios
    .map((e) => e.item_id ?? 0)
    .filter(Boolean)
    .join(',');
  useEffect(() => {
    if (!f.ars_id || !items) return setPide([]);
    let vivo = true;
    void coberturaArs(f.ars_id, items, f.ars_plan.trim())
      .then((ts) => {
        if (!vivo) return;
        const por = new Map(ts.map((t) => [t.item_id, t]));
        setPide(f.estudios.filter((e) => e.item_id && por.get(e.item_id)?.requiere_autorizacion).map((e) => e.estudio));
        if (f.estudios.some((e) => e.item_id && por.has(e.item_id) && !e.cobertura))
          poner(
            'estudios',
            f.estudios.map((e) => {
              const t = e.item_id ? por.get(e.item_id) : undefined;
              return t && !e.cobertura ? { ...e, cobertura: String(cubreTarifa(neto(e), t)) } : e;
            }),
          );
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [f.ars_id, items, f.ars_plan]); // eslint-disable-line react-hooks/exhaustive-deps
  return pide;
}

export function Seguro({ f, poner, op, pide }: { f: FormCita; poner: Poner; op: OpcionesAgenda; pide: string[] }) {
  const set = (i: number, v: string) =>
    poner(
      'estudios',
      f.estudios.map((e, k) => (k === i ? { ...e, cobertura: v } : e)),
    );
  const lineas = f.estudios.filter((e) => e.estudio.trim());
  const ars = [
    { valor: '0', etiqueta: 'Sin seguro (paga el paciente)' },
    ...op.ars.map((a) => ({ valor: String(a.id), etiqueta: a.nombre })),
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Seleccion
          etiqueta="ARS"
          opciones={ars}
          valor={String(f.ars_id ?? 0)}
          onCambiar={(v) => poner('ars_id', Number(v) || null)}
        />
        {f.ars_id && (
          <>
            <Campo
              etiqueta="Número de afiliado"
              maxLength={40}
              value={f.ars_afiliado}
              onChange={(e) => poner('ars_afiliado', e.target.value)}
            />
            <Campo
              etiqueta="Plan"
              maxLength={60}
              placeholder="Básico, Platino…"
              value={f.ars_plan}
              onChange={(e) => poner('ars_plan', e.target.value)}
            />
            <Campo
              etiqueta="Autorización"
              maxLength={40}
              placeholder="Número que da la ARS"
              value={f.ars_autorizacion}
              onChange={(e) => poner('ars_autorizacion', e.target.value)}
            />
          </>
        )}
      </div>
      {f.ars_id && lineas.length > 0 && (
        <>
          <ul className="m-0 flex list-none flex-col divide-y divide-border rounded-lg border border-border p-0">
            {f.estudios.map(
              (e, i) =>
                e.estudio.trim() && (
                  <li key={i} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2">
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm break-words">{e.estudio}</span>
                      <small className="text-xs text-muted-foreground tabular-nums">{dinero(neto(e))}</small>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      Cubre la ARS
                      <Campo
                        className="w-28"
                        inputMode="decimal"
                        placeholder="0.00"
                        aria-label={`Lo que cubre la ARS de ${e.estudio}`}
                        value={e.cobertura}
                        onChange={(x) => set(i, x.target.value.replace(/[^\d.]/g, ''))}
                      />
                    </span>
                  </li>
                ),
            )}
          </ul>
          {pide.length > 0 && !f.ars_autorizacion.trim() && (
            <Aviso tono="aviso">
              La ARS pide autorización para {pide.join(', ')}: escribe el número antes de agendar.
            </Aviso>
          )}
          <p className="m-0 text-xs text-muted-foreground">
            Cubre la ARS <b className="text-foreground tabular-nums">{dinero(cobertura(f))}</b> · Paga el paciente{' '}
            <b className="text-foreground tabular-nums">{dinero(pagaPaciente(f))}</b>
          </p>
        </>
      )}
    </div>
  );
}
