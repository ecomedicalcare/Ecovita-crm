import { COL_TITULO } from './vistas/clases';
import { createElement } from 'react';
import { BotonIcono } from '@/kit/Boton';
import type { CitaAgenda, OpcionesAgenda } from '@ecovita/shared';
import type { Columna } from './vistas/Rejilla';
import { NOMBRES_DIA, diaCorto, diaIso, horarioDe, lunes, porDia, sumar } from './util';

/** Columnas de la rejilla de horas: un día (Día), siete (Semana) o un médico cada una (Por médico, según su horario). */
/** `imprimir`: en «Médicos», la impresora junto al nombre imprime el cierre de caja de ese médico ese día. */
/** pon-4b (A12): `enCentro` = médico → hora de su entrada de hoy (si es empleado y marcó); sale bajo su nombre solo hoy. */
const horaCorta = (h: string) => new Date(`2000-01-01T${h}:00`).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });
export function columnasDe(vista: string, fe: string, hoy: string, citas: CitaAgenda[], fest: Record<string, string>, op: OpcionesAgenda, medico: number, irDia: (d: string) => void, imprimir?: (medicoId: number) => void, enCentro?: Map<number, string>): Columna[] {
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
    const meds = op.medicos.filter((m) => (!medico || m.id === medico) && (citas.some((c) => deMed(c, m.id)) || m.horario.some((x) => x.dia === dia) || (fe === hoy && !!enCentro?.has(m.id))));
    const cols: Columna[] = meds.map((m) => {
      const hm = m.horario.filter((x) => x.dia === dia);
      return {
        clave: String(m.id), fecha: fe, medico: m.id,
        titulo: createElement('span', { className: COL_TITULO.medico }, createElement('span', null, `${m.titulo} ${m.nombre} ${m.apellido}`),
          imprimir ? createElement(BotonIcono, { className: COL_TITULO.imprimir, icono: 'printer', etiqueta: `Imprimir el cierre de caja de ${m.titulo} ${m.nombre} ${m.apellido} (este día)`,
            onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); imprimir(m.id); } }) : null), sub: [m.especialidad, fe === hoy && enCentro?.has(m.id) ? `En el centro desde las ${horaCorta(enCentro.get(m.id)!)}` : null].filter(Boolean).join(' · ') || undefined, esHoy: fe === hoy, citas: citas.filter((c) => deMed(c, m.id)),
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
