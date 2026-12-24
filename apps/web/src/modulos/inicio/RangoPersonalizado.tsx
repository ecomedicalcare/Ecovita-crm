import { useEffect, useState } from 'react';
import { rangoPersonalizadoSchema } from '@ecovita/shared';
import { Boton, Fecha, useErrores } from '@/kit';
import type { FiltroPanel } from './usePanel';

/** Período personalizado (M3, FRM-001): las dos fechas con su error bajo el campo, con la misma regla que la API. */
export function RangoPersonalizado({ f, setF }: { f: FiltroPanel; setF: (f: FiltroPanel) => void }) {
  const [desde, setDesde] = useState(f.desde), [hasta, setHasta] = useState(f.hasta);
  // Si el período cambia desde fuera (otra pestaña, «Más períodos»), los campos lo siguen
  useEffect(() => { setDesde(f.desde); setHasta(f.hasta); }, [f.desde, f.hasta]);
  const e = useErrores(() => rangoPersonalizadoSchema.safeParse({ desde, hasta }));
  return (
    <form className="flex flex-wrap items-start gap-2 print:hidden" noValidate
      onSubmit={(x) => { x.preventDefault(); const r = e.validar(); if (r) setF({ ...f, ...r }); }}>
      <Fecha etiqueta="Desde" obligatorio valor={desde} max={hasta || undefined} onCambiar={(v) => { setDesde(v); e.para('desde').onCambio(); }} error={e.para('desde').error} />
      <Fecha etiqueta="Hasta" obligatorio valor={hasta} min={desde || undefined} onCambiar={(v) => { setHasta(v); e.para('hasta').onCambio(); }} error={e.para('hasta').error} />
      <Boton variante="primary" type="submit" className="self-end">Aplicar período</Boton>
    </form>
  );
}
