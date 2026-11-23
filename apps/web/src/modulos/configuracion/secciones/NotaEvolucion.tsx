import { useEffect, useState } from 'react';
import { frasesATexto, frasesDeTexto, type FrasesNota, type SeccionSoap } from '@ecovita/shared';
import { Boton, Icono, Interruptor } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './secciones.css';

/**
 * Documentos clínicos › Nota de Evolución = pestaña «notaevolucion» del CRM (RONDA 12): frases rápidas SOAP por sección
 * («Etiqueta | texto», ___ para completar, «Sugeridas») y la firma y el sello en el PDF. «Adjuntos y edición» ya no
 * aplica en Ecognia (flujo clínico aprobado: la nota firmada se corrige con adenda y los estudios vienen de la Evaluación).
 */
type Frases = Partial<Record<SeccionSoap, Record<string, string>>>;
const SECS: [SeccionSoap, string, string][] = [['subjetivo', 'S · Subjetivo', 'message-circle'], ['objetivo', 'O · Objetivo', 'stethoscope'], ['analisis', 'A · Análisis', 'brain'], ['plan', 'P · Plan', 'list-checks']];
const COLOR: Record<SeccionSoap, string> = { subjetivo: '#2563eb', objetivo: '#0d9488', analisis: '#7c3aed', plan: '#ea580c' };

function Soap({ s }: { s: Seccion }) {
  const sug = s.d!.extra.sugeridas as FrasesNota, guardadas = (s.b<Frases>('notaevol_frases') ?? {});
  const [txt, setTxt] = useState<Record<string, string>>({});
  useEffect(() => {
    setTxt(Object.fromEntries(SECS.map(([k]) => [k, frasesATexto(guardadas[k] && Object.keys(guardadas[k]!).length ? guardadas[k]! : sug[k])])));
  // Solo al cargar (o volver a cargar) lo guardado
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.d]);
  const cambiar = (k: SeccionSoap, t: string) => {
    setTxt((x) => ({ ...x, [k]: t }));
    const f = frasesDeTexto(t), nuevo: Frases = { ...guardadas };
    // Igual a las sugeridas o vacía = no se guarda (vuelve a las sugeridas)
    if (!Object.keys(f).length || frasesATexto(f) === frasesATexto(sug[k])) delete nuevo[k]; else nuevo[k] = f;
    s.poner('notaevol_frases', nuevo);
  };
  return (
    <Tarjeta icono="message-square-quote" tinte="violet" titulo="Frases rápidas SOAP" desc="Botones que insertan texto con un clic en cada sección de la nota">
      <p className="cfg-hint">Una frase por línea con el formato <code>Etiqueta | texto que se inserta</code>. Use <code>___</code> para los espacios a completar.
        Máximo 20 por sección; una sección vacía vuelve a las sugeridas.</p>
      <div className="cfg-soap">{SECS.map(([k, titulo, ico]) => {
        const f = frasesDeTexto(txt[k] ?? '');
        return (
          <div key={k} className="cfg-soap__col" style={{ ['--tc' as string]: COLOR[k] }}>
            <div className="cfg-soap__head"><span className="cfg-soap__tag"><Icono n={ico} /> {titulo}</span>
              <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => cambiar(k, frasesATexto(sug[k]))} title="Volver a las frases sugeridas">Sugeridas</Boton></div>
            <textarea className="ck-textarea cfg-soap__ta" rows={7} maxLength={9000} value={txt[k] ?? ''} onChange={(e) => cambiar(k, e.target.value)} aria-label={`Frases de ${titulo}`} />
            <div className="cfg-soap__prev">{Object.keys(f).map((e) => <span key={e} title={f[e]}>{e}</span>)}<small>{Object.keys(f).length}/20</small></div>
          </div>);
      })}</div>
    </Tarjeta>
  );
}

export function NotaEvolucion() {
  const s = useSeccion('notaevolucion');
  return (
    <MarcoSeccion s={s} titulo="Nota de Evolución">{() => <>
      <Tarjeta icono="paperclip" tinte="violet" titulo="Adjuntos y edición" desc="Cómo funciona en Ecognia (flujo clínico aprobado por Carlos)">
        <p className="cfg-hp-nota"><Icono n="info" /> <span>Una nota firmada ya no se reabre: se corrige con una <b>adenda</b>. Los estudios de la nota vienen de su
          <b> Evaluación médica</b> (los adjuntos viejos del CRM se ven de solo lectura). Por eso «Reabrir solo el superadministrador» y los límites de adjuntos del CRM no aplican aquí.</span></p>
      </Tarjeta>
      <Soap s={s} />
      <Tarjeta icono="file-text" titulo="PDF de la nota de evolución" desc="Firma y sello salen de la ficha del médico (módulo Médicos)">
        <Fila titulo="Mostrar firma" desc="Imagen de la firma del médico, si fue cargada"><Interruptor checked={s.b<boolean>('notaevol_pdf_firma')} onChange={(e) => s.poner('notaevol_pdf_firma', e.target.checked)} aria-label="Mostrar firma" /></Fila>
        <Fila titulo="Mostrar sello del médico" desc="Imagen del sello personal del médico, si fue cargado"><Interruptor checked={s.b<boolean>('notaevol_pdf_sello_medico')} onChange={(e) => s.poner('notaevol_pdf_sello_medico', e.target.checked)} aria-label="Mostrar sello del médico" /></Fila>
      </Tarjeta>
    </>}</MarcoSeccion>
  );
}
