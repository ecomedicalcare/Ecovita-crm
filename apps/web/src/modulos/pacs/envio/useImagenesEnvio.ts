import { useEffect, useMemo, useState } from 'react';
import { archivosDelModo, planAdjuntosPacs, type EstudioEnvioPacs, type ModoImagenesPacs } from '@ecovita/shared';

/**
 * pacs-e1: estado de «Imágenes que acompañan el informe». El modo arranca con lo de Configuración › PACS; al cambiar de
 * modo o de estudios, todo lo del modo queda marcado. El peso cuenta los PDF aproximados (se arman al enviar) y la API
 * vuelve a medir: si pasa del tope, el envío pide el enlace seguro (nada se corta en silencio).
 */
const PDF_APROX = 400 * 1024;

export function useImagenesEnvio(estudios: EstudioEnvioPacs[], modoInicial: ModoImagenesPacs, maxMb: number) {
  const [modo, setModo] = useState<ModoImagenesPacs>(modoInicial);
  const [quitadas, setQuitadas] = useState<number[]>([]), [porEnlace, setPorEnlace] = useState(false), [zip, setZip] = useState(false);
  useEffect(() => setModo(modoInicial), [modoInicial]);
  const clave = estudios.map((e) => e.id).join(',');
  useEffect(() => { setQuitadas([]); setPorEnlace(false); }, [modo, clave]);
  const items = useMemo(() => estudios.flatMap((e) => archivosDelModo(e, modo).map((a) => ({ ...a, numero: e.numero }))), [estudios, modo]);
  const marcadas = items.filter((a) => !quitadas.includes(a.id));
  const plan = planAdjuntosPacs(estudios.length * PDF_APROX, marcadas, maxMb);
  const cuenta = { collages: estudios.reduce((n, e) => n + e.collages.length, 0), imagenes: estudios.reduce((n, e) => n + e.imagenes.length, 0) };
  return {
    modo, setModo, items, marcadas, plan, cuenta, porEnlace, setPorEnlace, zip, setZip,
    marcar: (id: number, si: boolean) => setQuitadas((q) => (si ? q.filter((x) => x !== id) : [...q, id])),
    todas: (si: boolean) => setQuitadas(si ? [] : items.map((a) => a.id)),
    /** Lo que va a la API: el modo, los ids marcados y cómo van. */
    cuerpo: () => ({ modo, archivos: marcadas.map((a) => a.id), por_enlace: porEnlace && marcadas.length > 0, zip: zip && plan.zip }),
    /** Falta decidir: pasa del tope y no se eligió el enlace. */
    bloquea: modo !== 'ninguna' && marcadas.length > 0 && !plan.cabe && !porEnlace,
  };
}
export type ImagenesEnvio = ReturnType<typeof useImagenesEnvio>;
