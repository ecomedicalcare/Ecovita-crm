import { COL_TITULO } from './vistas/clases';
import { createElement } from 'react';
import type { CitaAgenda, OpcionesAgenda } from '@ecovita/shared';
import type { Columna } from './vistas/Rejilla';
import { NOMBRES_DIA, diaCorto, diaIso, horarioDe, lunes, porDia, sumar } from './util';
import '@/kit/estilos/modulos/agenda.css';

/** Columnas de la rejilla de horas: un día (Día), siete (Semana) o un médico cada una (Por médico, según su horario). */
/** `imprimir`: en «Médicos», la impresora junto al nombre imprime el cierre de caja de ese médico ese día. */
export function columnasDe(vista: string, fe: string, hoy: string, citas: CitaAgenda[], fest: Record<string, string>, op: OpcionesAgenda, medico: number, irDia: (d: string) => void, imprimir?: (medicoId: number) => void): Columna[] {
  if (vista === 'week') {
    const por = porDia(citas);
    return Array.from({ length: 7 }, (_, i) => sumar(lunes(fe), i)).map((d) => {
      const h = horarioDe(d, op.horarios);
      const titulo = createElement('button', { type: 'button', className: COL_TITULO.dia, onClick: () => irDia(d) }, `${NOMBRES_DIA[diaIso(d) - 1]} `, createElement('b', null, Number(d.slice(8))));
      return { clave: d, fecha: d, titulo, sub: fest[d], citas: por.get(d) ?? [], esHoy: d === hoy, inactiva: !h.laborable || !!fest[d], marca: fest[d] ? 'festivo' as const : !h.laborable ? 'nolab' as const : undefined, rango: [h.inicio, h.fin], pausa: h.pausa };
    });
  }
  if (vista === 'medicos') {
    const dia = diaIso(fe);
    const deMed = (c: CitaAgenda, id: number) => c.medico_id === id || c.estudios.some((e) => e.medico_id === id);
    const meds = op.medicos.filter((m) => (!medico || m.id === medico) && (citas.some((c) => deMed(c, m.id)) || m.horario.some((x) => x.dia === dia)));
    const cols: Columna[] = meds.map((m) => {
      const hm = m.horario.filter((x) => x.dia === dia);
      return {
        clave: String(m.id), fecha: fe, medico: m.id,
        titulo: createElement('span', { className: COL_TITULO.medico }, createElement('span', null, `${m.titulo} ${m.nombre} ${m.apellido}`),
          imprimir ? createElement('button', { type: 'button', className: COL_TITULO.imprimir, title: `Imprimir el cierre de caja de ${m.titulo} ${m.nombre} ${m.apellido} (este día)`,
            'aria-label': `Imprimir el cierre de caja de ${m.titulo} ${m.nombre} ${m.apellido}`, onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); imprimir(m.id); } },
            createElement('svg', { viewBox: '0 0 24 24', 'aria-hidden': true }, createElement('path', { d: 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' }),
              createElement('path', { d: 'M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6' }), createElement('rect', { x: 6, y: 14, width: 12, height: 8, rx: 1 }))) : null), sub: m.especialidad ?? undefined, esHoy: fe === hoy, citas: citas.filter((c) => deMed(c, m.id)),
        inactiva: !hm.length, rango: hm.length ? [hm.map((x) => x.inicio).sort()[0]!, hm.map((x) => x.fin).sort().slice(-1)[0]!] : undefined,
      };
    });
    const sin = citas.filter((c) => !c.medico_id && !c.estudios.some((e) => e.medico_id));
    if (sin.length || !cols.length) cols.push({ clave: 'sin', fecha: fe, titulo: 'Sin médico asignado', citas: sin, esHoy: fe === hoy });
    return cols;
  }
  const h = horarioDe(fe, op.horarios);
  return [{ clave: fe, fecha: fe, titulo: diaCorto(fe), sub: fest[fe], citas, esHoy: fe === hoy, inactiva: !h.laborable || !!fest[fe], marca: fest[fe] ? 'festivo' : !h.laborable ? 'nolab' : undefined, rango: [h.inicio, h.fin], pausa: h.pausa }];
}
