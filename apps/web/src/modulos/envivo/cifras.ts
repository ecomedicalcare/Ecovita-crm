import { cambioPct, porciento, type EnVivo } from '@ecovita/shared';
import { cambioCifra, money, nf } from '@/kit';
import type { Cifra } from '@/kit/Cifras';
import { DIA_SEMANA } from './clases';

/**
 * Las cuatro cifras de arriba de «En vivo» (Carlos, 1-ene-2027: lo que el equipo administrativo necesita de un vistazo):
 * 1. Cobrado hoy, frente a lo cobrado el mismo día de la semana pasada HASTA ESTA HORA (el día entero engañaría);
 * 2. Pacientes atendidos de los de hoy, con su medidor;
 * 3. Sala de espera: cuántos esperan y cuánto, en aviso si alguien pasa de 30 minutos;
 * 4. Por cobrar: atendidos hoy que aún no pagan (lo que se escapa si nadie lo revisa).
 * Cada cifra sale solo si la persona tiene el bloque (cobros por su tema de aviso; el día, por ver citas).
 */
export function cifrasEnVivo(d: EnVivo, ahora = new Date()): Cifra[] {
  const out: Cifra[] = [], c = d.cobros, dia = d.dia, nombreDia = DIA_SEMANA();
  if (c) {
    const delta = cambioPct(c.total, c.antes_a_esta_hora);
    const hasta = ahora.getHours();
    out.push({ icono: 'banknote', etiqueta: 'Cobrado hoy', valor: money(c.total), cambio: cambioCifra(delta),
      titulo: c.antes_a_esta_hora > 0 ? `El ${nombreDia} pasado, a esta hora, se había cobrado ${money(c.antes_a_esta_hora)}` : undefined,
      // Sin cobros aquel día no hay con qué comparar: solo la cantidad de hoy
      nota: `${nf(c.cantidad)} ${c.cantidad === 1 ? 'cobro' : 'cobros'}${c.antes_a_esta_hora > 0 ? ` · el ${nombreDia} pasado a esta hora: ${money(c.antes_a_esta_hora)}` : ''}`,
      grafico: { tipo: 'barras', v: c.horas.filter((h) => h.h <= hasta).map((h) => h.hoy) } });
  }
  if (dia) {
    const e = dia.estados;
    out.push({ icono: 'user-check', etiqueta: 'Pacientes atendidos', valor: `${nf(e.completada)} de ${nf(dia.total)}`,
      nota: [e.en_atencion && `${nf(e.en_atencion)} en atención`, `${nf(e.por_llegar)} por llegar`, e.no_show && `${nf(e.no_show)} no vinieron`].filter(Boolean).join(' · '),
      titulo: `${porciento(e.completada, dia.total)} % de las citas de hoy ya se atendieron`,
      grafico: { tipo: 'medidor', valor: e.completada, total: Math.max(1, dia.total) } });
    const s = dia.espera;
    out.push({ icono: 'hourglass', etiqueta: 'En sala ahora', valor: nf(e.en_sala),
      cambio: s.mas_30 ? { texto: `${nf(s.mas_30)} > 30 min`, tono: 'aviso' } : undefined, alerta: s.mas_30 > 0,
      nota: e.en_sala ? `Esperan ${nf(s.ahora_min ?? 0)} min en promedio` : s.promedio_min !== null ? `Hoy se esperó ${nf(s.promedio_min)} min en promedio` : 'Nadie esperando' });
  }
  if (c) out.push({ icono: 'receipt', etiqueta: 'Por cobrar', valor: money(c.por_cobrar.monto), alerta: c.por_cobrar.citas > 0,
    nota: c.por_cobrar.citas ? `${nf(c.por_cobrar.citas)} ${c.por_cobrar.citas === 1 ? 'paciente atendido' : 'pacientes atendidos'} sin cobrar` : 'Todo lo atendido está cobrado' });
  return out;
}
