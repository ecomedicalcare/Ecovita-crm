import { useMemo, useState } from 'react';
import type { TextosIdiomaCert } from '@ecovita/shared';
import { Campo, CampoArea, PestanasGoo } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { ESPECIALIDAD_EN, ETIQUETAS, NACIONALIDAD_EN } from '../pdf/diccionario';
import { FRASES_EN } from '../pdf/otros';

/**
 * Todos los textos del PDF de un idioma creado, para corregir la traducción: frases del encabezado y del pie, etiquetas,
 * nacionalidades y especialidades. Cada fila muestra a qué corresponde en español y, de guía, el texto en inglés.
 */
const FRASES_ES: Record<string, string> = {
  yo: '«Yo» (inicio del encabezado)', dr: 'Título del médico (Dr.)', dra: 'Título de la médica (Dra.)', y: '«y» entre especialidades',
  portador_ced: '«portador de la cédula»', exequatur: '«número de exequátur»', certifico: '«…hago constar que»', infante: '«la infante» (0–5 años)',
  nino: '«el niño» (6–11)', nina: '«la niña» (6–11)', adolescente: '«el / la adolescente» (12–18)', sr: '«el señor»', sra: '«la señora»',
  edad: 'Edad — {N} = años', nacionalidad: 'Nacionalidad — {X} = país', titular_de: '«portador de» (documento del paciente)', doc_ced: '«cédula No.»',
  doc_pas: '«pasaporte No.»', evaluado: '«fue evaluado médicamente…»', pie: 'Pie con la fecha — {FECHA}', incapacidad: 'Cuerpo de incapacidad laboral',
};
type Grupo = keyof TextosIdiomaCert;
const PEST = [
  { valor: 'frases', etiqueta: 'Encabezado y pie', icono: 'text-quote' },
  { valor: 'etiquetas', etiqueta: 'Etiquetas del PDF', icono: 'tags' },
  { valor: 'nacionalidad', etiqueta: 'Nacionalidades', icono: 'flag' },
  { valor: 'especialidad', etiqueta: 'Especialidades', icono: 'stethoscope' },
];
const unicos = (o: Record<string, string>) => Object.entries(o).filter(([, v], i, a) => a.findIndex(([, x]) => x === v) === i);

export function TextosIdioma({ textos, onCambiar }: { textos: TextosIdiomaCert; onCambiar: (t: TextosIdiomaCert) => void }) {
  const [g, setG] = useState<Grupo>('frases');
  const filas = useMemo((): [string, string, string][] => {
    if (g === 'frases') return Object.entries(FRASES_EN).map(([k, en]) => [k, FRASES_ES[k] ?? k, en]);
    if (g === 'etiquetas') return Object.entries(ETIQUETAS).map(([k, v]) => [k, v.es, v.en]);
    return unicos(g === 'nacionalidad' ? NACIONALIDAD_EN : ESPECIALIDAD_EN).map(([k, en]) => [k, k, en]);
  }, [g]);
  /** En nacionalidades y especialidades, la misma traducción va a todas las formas (dominicana / dominicano). */
  const poner = (k: string, v: string) => {
    const src = g === 'nacionalidad' ? NACIONALIDAD_EN : g === 'especialidad' ? ESPECIALIDAD_EN : null, en = src?.[k];
    const claves = src && en ? Object.keys(src).filter((x) => src[x] === en) : [k];
    onCambiar({ ...textos, [g]: { ...textos[g], ...Object.fromEntries(claves.map((x) => [x, v])) } });
  };
  return (
    <SeccionPanel titulo="Textos del PDF en este idioma" icono="text-quote" className="gap-4">
      <PestanasGoo etiqueta="Grupo de textos" activa={g} onCambiar={(v) => setG(v as Grupo)} pestanas={PEST} />
      <div className="scroll-fino grid max-h-96 items-start gap-4 overflow-y-auto p-1 sm:grid-cols-2" role="tabpanel" aria-label={PEST.find((p) => p.valor === g)?.etiqueta}>
        {filas.map(([k, es, en]) => (en.length > 70
          ? <CampoArea key={k} className="sm:col-span-2" etiqueta={es} ayuda={en} rows={en.length > 300 ? 6 : 2} value={textos[g][k] ?? ''} onChange={(e) => poner(k, e.target.value)} />
          : <Campo key={k} etiqueta={es} ayuda={en} value={textos[g][k] ?? ''} onChange={(e) => poner(k, e.target.value)} />))}
      </div>
    </SeccionPanel>
  );
}
