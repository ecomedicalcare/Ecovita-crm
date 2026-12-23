import type { MutableRefObject } from 'react';
import { SECCIONES_INFORME, llenarConMedidas, textoMedida, type InformeEquipo, type SeccionInforme } from '@ecovita/shared';
import { Boton, fechaHora, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { SeccionPacs } from '../comun/Bloques';
import { LISTA, SUB } from '../comun/clases';
import type { SeccionRef } from '../hoja/tipos';

/**
 * pacs-d3c · las medidas que mandó el ecógrafo (DICOM SR). «Llenar campos» pone cada una en el campo numérico de la
 * plantilla con su nombre (DBP, LF, CC…), convertida a la unidad del campo; lo que el médico ya escribió no se toca.
 */
interface P { informes: InformeEquipo[]; editores: MutableRefObject<Partial<Record<SeccionInforme, SeccionRef | null>>>; alCambiar: () => void; soloLectura: boolean }

export function MedidasEquipo({ informes, editores, alCambiar, soloLectura }: P) {
  const todas = informes.flatMap((x) => x.medidas);
  if (!todas.length) return null;
  const llenar = () => {
    let n = 0;
    for (const s of SECCIONES_INFORME) {
      const ed = editores.current[s.k], r = ed ? llenarConMedidas(ed.html(), todas) : null;
      if (ed && r?.llenados) { ed.cargar(r.html); n += r.llenados; }
    }
    if (n) { alCambiar(); toast('ok', n === 1 ? 'Se llenó 1 campo con las medidas del equipo.' : `Se llenaron ${n} campos con las medidas del equipo.`); }
    else toast('info', 'Ningún campo vacío de la plantilla lleva el nombre de estas medidas.');
  };
  return (
    <SeccionPacs icono="ruler" titulo={<>Medidas del equipo <Insignia tono="neutro">{todas.length}</Insignia></>}
      extra={!soloLectura && <Boton variante="soft" tamano="sm" icono="wand-sparkles" onClick={llenar} title="Pone cada medida en el campo de la plantilla con su nombre">Llenar campos</Boton>}>
      <div className="grid gap-6">{informes.map((x, i) => <div key={i} className="grid gap-2">
        <span className={SUB}>{x.equipo} · {fechaHora(x.fecha)}</span>
        <ul className={LISTA}>{x.medidas.map((m, j) => <li key={j} className="flex min-w-0 items-baseline justify-between gap-2 text-sm">
          <span className="min-w-0 break-words">{m.nombre}{m.grupo && <small className="text-xs text-muted-foreground"> · {m.grupo}</small>}</span>
          <b className="shrink-0 font-semibold tabular-nums">{textoMedida(m)}</b></li>)}</ul>
      </div>)}</div>
    </SeccionPacs>
  );
}
