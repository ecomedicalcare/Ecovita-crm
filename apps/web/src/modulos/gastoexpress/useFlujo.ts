import { useRef, useState } from 'react';
import type { GxLectura, GxVia } from '@ecovita/shared';
import { toast } from '@/kit';
import * as api from './api';
import { ocrLocal, reducirFoto } from './captura';
import type { PasoEscaneo } from './Capturas';

/**
 * El flujo de captura de gasto-express.js: foto → se reduce aquí → se sube y la lee la IA; si no hay IA (o llegó al tope o
 * falló), se lee con el OCR del teléfono y ese texto se interpreta. El dictado y lo escrito van directo a «interpretar».
 * Al final abre la hoja «Confirma el gasto». Cancelar o cerrar sin guardar borra la foto temporal del servidor.
 */
export type Capa = null | 'voz' | 'texto' | { escaneo: PasoEscaneo } | { hoja: GxLectura; via: GxVia };
const VACIA: GxLectura = { token: null, fuente: 'ninguna', aviso: null, datos: null, clasificacion: null, origen_sugerido: null, duplicado: null };

export function useFlujo(alGuardar: (numero: string, mensaje: string) => void) {
  const [capa, setCapa] = useState<Capa>(null), [mini, setMini] = useState<string | null>(null), [pdf, setPdf] = useState(false), [avance, setAvance] = useState(0);
  const corte = useRef<AbortController | null>(null), token = useRef<string | null>(null);
  const limpiarMini = () => setMini((m) => { if (m) URL.revokeObjectURL(m); return null; });

  async function foto(f: File) {
    limpiarMini(); setPdf(f.type === 'application/pdf'); setAvance(0);
    const c = new AbortController(); corte.current = c;
    setCapa({ escaneo: 'subir' });
    try {
      const { blob, nombre, lienzo } = await reducirFoto(f);
      if (f.type !== 'application/pdf') setMini(URL.createObjectURL(blob));
      if (c.signal.aborted) return;
      window.setTimeout(() => { if (!c.signal.aborted) setCapa((x) => (x && typeof x === 'object' && 'escaneo' in x ? { escaneo: 'leer' } : x)); }, 500);
      let r = await api.leer(blob, nombre, c.signal);
      token.current = r.token;
      if (c.signal.aborted) return;
      if (r.fuente === 'ninguna' && lienzo) {
        setCapa({ escaneo: 'ocr' });
        const texto = await ocrLocal(lienzo, setAvance).catch(() => '');
        if (c.signal.aborted) return;
        setCapa({ escaneo: 'clasificar' });
        r = texto.trim().length >= 3 ? await api.interpretar(texto, 'ocr', r.token).catch(() => ({ ...VACIA, token: r.token, aviso: 'No se pudo leer la foto: completa los datos.' }))
          : { ...VACIA, token: r.token, aviso: 'No se pudo leer el texto de la foto: completa los datos.' };
      } else if (r.fuente === 'ninguna') r = { ...r, aviso: r.aviso ? `${r.aviso.replace(/ Se leerá en tu teléfono\.$/, '')} Completa los datos del PDF.` : 'Completa los datos del PDF.' };
      else setCapa({ escaneo: 'clasificar' });
      if (!c.signal.aborted) setCapa({ hoja: r, via: 'foto' });
    } catch (e) {
      if (c.signal.aborted) return;
      toast('error', (e as Error).message || 'No se pudo subir la foto.');
      cerrar();
    }
  }

  async function texto(t: string, modo: 'voz' | 'texto') {
    setCapa({ escaneo: 'clasificar' });
    try { setCapa({ hoja: await api.interpretar(t, modo), via: modo }); } catch (e) { toast('error', (e as Error).message); setCapa(modo); }
  }

  /** Cierra todo; si la foto no se guardó, se borra del servidor. */
  function cerrar(guardado = false) {
    corte.current?.abort(); corte.current = null;
    if (!guardado && token.current) void api.descartar(token.current);
    token.current = null; limpiarMini(); setCapa(null);
  }
  const terminar = (g: { numero: string; mensaje: string } | null) => { if (g) { cerrar(true); alGuardar(g.numero, g.mensaje); } else cerrar(); };
  const manual = () => setCapa({ hoja: VACIA, via: 'texto' });
  return { capa, setCapa, mini, pdf, avance, foto, texto, cerrar, terminar, manual };
}
