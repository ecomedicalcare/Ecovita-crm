import { ANTETITULO } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { hora12 } from '@/components/ecognia/CamposTiempo';

/**
 * Las horas libres de un día en «Mañana» y «Tarde» (UI-RS-008, auditoría 29-dic-2026): la misma pieza al reservar y al
 * cambiar la cita desde «Mi cita». Solo se muestran las libres.
 */
export function GruposHoras({ horas, hora, elegir }: { horas: string[]; hora: string; elegir: (h: string) => void }) {
  const grupos = [
    ['Mañana', horas.filter((x) => x < '12:00')],
    ['Tarde', horas.filter((x) => x >= '12:00')],
  ] as const;
  return grupos.map(
    ([t, hs]) =>
      hs.length > 0 && (
        <section key={t} className="grid gap-2">
          <h2 className={`${ANTETITULO} m-0`}>{t}</h2>
          <GrupoOpciones etiqueta={`Horas de la ${t.toLowerCase()}`} columnas={4}>
            {hs.map((x) => (
              <Opcion
                key={x}
                seleccionado={hora === x}
                onClick={() => elegir(x)}
                className="justify-center tabular-nums pointer-coarse:min-h-12"
              >
                {hora12(x)}
              </Opcion>
            ))}
          </GrupoOpciones>
        </section>
      ),
  );
}
