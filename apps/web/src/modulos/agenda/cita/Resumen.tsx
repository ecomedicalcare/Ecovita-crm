import type { OpcionesAgenda } from '@ecovita/shared';
import { Pares } from '@/components/ecognia/Bloques';
import { dinero, diaCorto, h12 } from '../util';
import { cobertura, pagaPaciente, total, type FormCita } from './estado';

/**
 * Resumen de la cita, al pie de la columna «Cuándo» (Carlos, 2-dic-2026): el paciente, la fecha y la hora en una sola
 * línea, el médico, los estudios con la duración y lo que se cobra (con la ARS, lo que paga el paciente).
 */
export function Resumen({ f, op, dur }: { f: FormCita; op: OpcionesAgenda; dur: number }) {
  const medico = op.medicos.find((m) => m.id === f.medico_id);
  const nombre = `${f.nombre} ${f.apellido}`.trim();
  const estudios = f.estudios.filter((e) => e.estudio.trim()).length;
  const cubre = cobertura(f);
  const cuando = [f.fecha && diaCorto(f.fecha), f.hora && h12(f.hora)].filter(Boolean).join(' · ');
  return (
    <section
      aria-label="Resumen de la cita"
      className="rounded-xl border border-border bg-card px-3.5 py-1.5 shadow-xs"
    >
      <Pares
        items={[
          { clave: 'Paciente', valor: <span className="break-words">{nombre || '—'}</span> },
          { clave: 'Fecha y hora', valor: <span className="whitespace-nowrap">{cuando || '—'}</span> },
          { clave: 'Médico', valor: medico ? `${medico.titulo} ${medico.nombre} ${medico.apellido}` : 'Sin asignar' },
          {
            clave: 'Estudios',
            valor: `${estudios ? `${estudios} estudio${estudios === 1 ? '' : 's'} · ` : ''}${dur} min`,
          },
          ...(cubre > 0
            ? [
                { clave: 'Total', valor: dinero(total(f)) },
                { clave: 'Cubre la ARS', valor: dinero(cubre) },
                { clave: 'Paga el paciente', valor: dinero(pagaPaciente(f)), fuerte: true },
              ]
            : [{ clave: 'Total', valor: dinero(total(f)), fuerte: true }]),
        ]}
      />
    </section>
  );
}
