import { edadMenor, leerSv, type EstadoSv, type LecturaSv, type SignosVitales as Signos } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { TEXTO, type Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { Icono } from './Icono';

/**
 * Signos vitales de solo lectura: UNA pieza para Historia, Consultorio, Notas y Evaluación (fcu-1, plan del flujo clínico
 * sin duplicados). Califica con la tabla única de shared (ACC/AHA 2017, Carlos 25-dic-2026) y dice el porqué en texto,
 * no solo con color. Con `antes`, marca cuánto cambió cada cifra respecto de la atención anterior.
 */
const TONO: Record<EstadoSv, Tono> = { ok: 'ok', aviso: 'aviso', alto: 'peligro', bajo: 'info', critico: 'peligro' };

function Cambio({ hoy, antes }: { hoy: LecturaSv; antes?: LecturaSv }) {
  if (hoy.n == null || antes?.n == null) return null;
  const f = hoy.decimales ? 10 : 1, d = Math.round((hoy.n - antes.n) * f) / f;
  const base = 'm-0 inline-flex items-center gap-1 text-xs font-semibold tabular-nums [&_svg]:size-4';
  if (!d) return <dd className={cn(base, 'text-muted-foreground')}><Icono n="equal" /> Igual que antes</dd>;
  // Subir es ámbar y bajar es azul: el cambio no siempre es bueno o malo (la calificación lo dice)
  return (
    <dd className={cn(base, d > 0 ? 'text-aviso-texto' : 'text-info-texto')}>
      <Icono n={d > 0 ? 'trending-up' : 'trending-down'} /> {d > 0 ? '+' : ''}{d.toLocaleString('es-DO')} desde la anterior
    </dd>
  );
}

export function SignosVitales({ signos, antes, edad }: { signos: Signos; antes?: Signos | null; edad?: string }) {
  const lista = leerSv(signos), previa = antes ? leerSv(antes) : [];
  if (!lista.length) return null;
  return (
    <div className="@container flex min-w-0 flex-col gap-2">
      {edad && edadMenor(edad) && <Aviso tono="aviso">Paciente de {edad}: las lecturas usan rangos de adulto y no aplican a su edad.</Aviso>}
      <dl className="m-0 grid min-w-0 grid-cols-1 gap-2 @3xs:grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-4">
        {lista.map((s) => (
          <div key={s.clave} className="flex min-w-0 flex-col gap-2 rounded-md bg-muted p-4">
            <dt className="text-xs text-muted-foreground">{s.etiqueta}</dt>
            <dd className="m-0 text-base font-semibold tabular-nums">{s.valor} <span className="text-xs font-normal text-muted-foreground">{s.unidad}</span></dd>
            {s.texto && s.estado && <dd className={cn('m-0 text-xs font-medium', TEXTO[TONO[s.estado]])}>{s.texto}</dd>}
            <Cambio hoy={s} antes={previa.find((p) => p.clave === s.clave)} />
          </div>
        ))}
      </dl>
    </div>
  );
}
