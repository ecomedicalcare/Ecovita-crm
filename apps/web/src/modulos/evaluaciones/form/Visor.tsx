import { useEffect, useState } from 'react';
import { FRECUENCIAS, LAB_VALORES, type ArchivoEval, type Extraido } from '@ecovita/shared';
import { Boton, Cargando, Icono, Modal, toast } from '@/kit';
import { Pares } from '@/components/ecognia/Bloques';
import { APOYO } from '../clases';
import { verArchivo } from './api';

/**
 * Visor propio de los reportes: el archivo llega por la API con sesión
 * como Blob y se muestra en un marco (PDF) o como imagen; «Descargar» guarda una copia. Y la confirmación de lo que
 * «Extraer datos» encontró, antes de pasarlo al formulario.
 */
export function ModalVisor({ archivo, cerrar }: { archivo: ArchivoEval | null; cerrar: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!archivo) return;
    let u: string | null = null, vivo = true;
    verArchivo(archivo.id).then((b) => { u = URL.createObjectURL(b); if (vivo) setUrl(u); }).catch((e: Error) => { toast('error', e.message); cerrar(); });
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); setUrl(null); };
  }, [archivo]); // eslint-disable-line react-hooks/exhaustive-deps
  const bajar = () => { if (!url || !archivo) return; const a = document.createElement('a'); a.href = url; a.download = archivo.nombre; a.click(); };
  return (
    <Modal abierto={!!archivo} onCerrar={cerrar} tamano="xl" icono="file-text" titulo={archivo?.nombre ?? 'Reporte'} subtitulo="Visor de estudios"
      pie={<><Boton variante="ghost" icono="download" disabled={!url} onClick={bajar}>Descargar</Boton><Boton variante="primary" onClick={cerrar}>Cerrar</Boton></>}>
      {!url ? <Cargando /> : archivo?.ext === 'pdf' ? <iframe className="h-visor-eval w-full rounded-md border border-border" src={url} title={archivo.nombre} />
        : archivo && <img className="mx-auto block max-h-visor-eval max-w-full rounded-md object-contain" src={url} alt={archivo.nombre} />}
    </Modal>
  );
}

const corto = (f: string) => (Number(f) >= 1000 ? `${Number(f) / 1000}k` : f);
export function ModalExtraido({ r, cerrar, aplicar }: { r: Extraido | null; cerrar: () => void; aplicar: (r: Extraido) => void }) {
  if (!r) return null;
  const filas: [string, string][] = [];
  if (r.audio) for (const o of ['od', 'oi'] as const) { const v = FRECUENCIAS.filter((f) => r.audio![o][String(f)] != null).map((f) => `${corto(String(f))}: ${r.audio![o][String(f)]}`); if (v.length) filas.push([o === 'od' ? 'Oído derecho (dB)' : 'Oído izquierdo (dB)', v.join(' · ')]); }
  if (r.espiro) for (const [k, t] of [['fvc', 'FVC (L)'], ['fvc_pct', 'FVC (% pred.)'], ['fev1', 'FEV1 (L)'], ['fev1_pct', 'FEV1 (% pred.)'], ['ratio', 'FEV1/FVC (%)']] as const) if (r.espiro[k] != null) filas.push([t, String(r.espiro[k])]);
  if (r.lab) for (const [k, t, u] of LAB_VALORES) if (r.lab[k] != null) filas.push([t, `${r.lab[k]} ${u}`]);
  if (r.rx) { if (r.rx.resultado) filas.push(['Resultado', r.rx.resultado === 'normal' ? 'Normal' : 'Anormal']); if (r.rx.hallazgos) filas.push(['Hallazgos', r.rx.hallazgos]); }
  return (
    <Modal abierto onCerrar={cerrar} icono={r.fuente === 'ia' ? 'sparkles' : 'scan-text'} titulo="Datos encontrados en el reporte"
      subtitulo={`${r.fuente === 'ia' ? 'Leído con IA externa' : 'Lectura propia del sistema'} · ${r.encontrados} dato(s). Revisa antes de pasarlos.`}
      pie={<><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="check" onClick={() => aplicar(r)}>Pasar al formulario</Boton></>}>
      <Pares items={filas.map(([clave, valor]) => ({ clave, valor }))} />
      <p className={`${APOYO} mt-4`}><Icono n="info" /> Solo se llenan los campos encontrados; lo que ya escribiste en los demás no cambia.</p>
    </Modal>
  );
}
