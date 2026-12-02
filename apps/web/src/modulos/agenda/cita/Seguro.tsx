import { cn } from '@/lib/utils';
import { FORM, SEGURO, nota } from './clases';
import { useEffect, useState } from 'react';
import { cubreTarifa, type OpcionesAgenda } from '@ecovita/shared';
import { Icono } from '@/kit';
import { coberturaArs, seguros } from '../api';
import { dinero } from '../util';
import { cobertura, neto, pagaPaciente, type FormCita, type Poner } from './estado';

/**
 * Seguro (ARS) de la cita · fin-9a (docs/plan-seguros-ars.md): la ARS, el afiliado, la autorización y lo que cubre de cada
 * estudio. Al elegir un paciente con seguro se llena solo con su seguro principal. El paciente paga solo la diferencia; lo de
 * la ARS se le reclama cuando la cita se completa.
 */
export function Seguro({ f, poner, op }: { f: FormCita; poner: Poner; op: OpcionesAgenda }) {
  useEffect(() => {
    if (!f.paciente_id || f.ars_id) return;
    let vivo = true;
    void seguros(f.paciente_id).then((l) => {
      const s = l[0];
      if (vivo && s && !f.ars_id) { poner('ars_id', s.ars_id); poner('ars_afiliado', s.afiliado); poner('ars_plan', s.plan ?? ''); }
    }).catch(() => undefined);
    return () => { vivo = false; };
  }, [f.paciente_id]); // eslint-disable-line react-hooks/exhaustive-deps
  // fin-9b: con la ARS y los estudios elegidos, la cobertura se llena sola con su tarifario (solo donde está vacía);
  // fin-9e: con la tarifa del plan del afiliado si la tiene
  const [pide, setPide] = useState<string[]>([]);
  const items = f.estudios.map((e) => e.item_id ?? 0).filter(Boolean).join(',');
  useEffect(() => {
    if (!f.ars_id || !items) return setPide([]);
    let vivo = true;
    void coberturaArs(f.ars_id, items, f.ars_plan.trim()).then((ts) => {
      if (!vivo) return;
      const por = new Map(ts.map((t) => [t.item_id, t]));
      setPide(f.estudios.filter((e) => e.item_id && por.get(e.item_id)?.requiere_autorizacion).map((e) => e.estudio));
      if (f.estudios.some((e) => e.item_id && por.has(e.item_id) && !e.cobertura))
        poner('estudios', f.estudios.map((e) => { const t = e.item_id ? por.get(e.item_id) : undefined; return t && !e.cobertura ? { ...e, cobertura: String(cubreTarifa(neto(e), t)) } : e; }));
    }).catch(() => undefined);
    return () => { vivo = false; };
  }, [f.ars_id, items, f.ars_plan]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (i: number, v: string) => poner('estudios', f.estudios.map((e, k) => (k === i ? { ...e, cobertura: v } : e)));
  const cubre = cobertura(f), lineas = f.estudios.filter((e) => e.estudio.trim());
  return (
    <section className={FORM.seccion}>
      <h3><Icono n="shield-plus" /> Seguro (ARS)</h3>
      <div className={cn('ck-grid', f.ars_id ? 'ck-grid--4' : 'ck-grid--3', FORM.campos)}>
        <label className="ck-field"><span className="ck-label">ARS</span>
          <select className="ck-select" value={f.ars_id ?? ''} onChange={(e) => poner('ars_id', Number(e.target.value) || null)}>
            <option value="">Sin seguro (paga el paciente)</option>{op.ars.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select></label>
        {f.ars_id && <>
          <label className="ck-field"><span className="ck-label">Número de afiliado</span>
            <input className="ck-input" maxLength={40} value={f.ars_afiliado} onChange={(e) => poner('ars_afiliado', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-label">Plan</span>
            <input className="ck-input" maxLength={60} placeholder="Básico, Platino…" value={f.ars_plan} onChange={(e) => poner('ars_plan', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-label">Autorización</span>
            <input className="ck-input" maxLength={40} placeholder="Número que da la ARS" value={f.ars_autorizacion} onChange={(e) => poner('ars_autorizacion', e.target.value)} /></label>
        </>}
      </div>
      {f.ars_id && lineas.length > 0 && <>
        <ul className={SEGURO.lista}>{f.estudios.map((e, i) => e.estudio.trim() && (
          <li key={i}><span>{e.estudio}<small>{dinero(neto(e))}</small></span>
            <label className={SEGURO.valor}>Cubre la ARS <input className="ck-input" inputMode="decimal" placeholder="0.00" aria-label={`Lo que cubre la ARS de ${e.estudio}`}
              value={e.cobertura} onChange={(x) => set(i, x.target.value.replace(/[^\d.]/g, ''))} /></label>
          </li>))}</ul>
        {pide.length > 0 && !f.ars_autorizacion.trim() && <p className={nota('aviso')} role="status"><Icono n="triangle-alert" />La ARS pide autorización para {pide.join(', ')}: escribe el número antes de agendar.</p>}
        <p className={cn('ck-hint', SEGURO.total)}>Cubre la ARS <b>{dinero(cubre)}</b> · Paga el paciente <b>{dinero(pagaPaciente(f))}</b></p>
      </>}
    </section>
  );
}
