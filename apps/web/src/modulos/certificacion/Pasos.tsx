import type { Certificacion } from '@ecovita/shared';
import { Pasos as PasosKit } from '@/components/ecognia/Pasos';

/** Columna de la izquierda: el progreso y los 12 pasos (✓ listo, el abierto marcado, ◐ en curso). Pasos del kit (ui-4 D3). */
export function Pasos({ c, abierto, abrir }: { c: Certificacion; abierto: number; abrir: (n: number) => void }) {
  return (
    <aside className="ck-card cert-lado">
      <PasosKit
        vertical
        libre
        etiqueta="Pasos de la certificación"
        rotulo="Progreso"
        progreso={c.progreso}
        pasos={c.pasos.map((p) => ({
          t: p.titulo,
          estado: p.estado === 'listo' ? 'hecho' : p.estado === 'en_curso' ? 'curso' : 'pendiente',
        }))}
        actual={c.pasos.findIndex((p) => p.n === abierto)}
        abrir={(i) => {
          const p = c.pasos[i];
          if (p) abrir(p.n);
        }}
      />
    </aside>
  );
}
