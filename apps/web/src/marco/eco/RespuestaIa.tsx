import { useState } from 'react';
import { sinMarcas, type DocumentoEco, type RespuestaEco } from '@ecovita/shared';
import { Boton, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import * as api from './api';
import { TextoIa } from './TextoIa';
import type { Turno, useEco } from './useEco';

/** eco-7b · Lo que contestó la IA de pago: el texto, el documento con su PDF, la imagen y las páginas que consultó. */
const TOQUE = 'pointer-coarse:min-h-12';
const copiar = (t: string) => navigator.clipboard.writeText(sinMarcas(t)).then(() => toast('ok', 'Copiado.'), () => toast('error', 'No se pudo copiar. Selecciona el texto.'));

function Documento({ d }: { d: DocumentoEco }) {
  const [ocupado, setOcupado] = useState(false);
  const pdf = async () => {
    setOcupado(true);
    try {
      const [m, centro] = await Promise.all([import('./documentoPdf'), api.membrete()]);
      const url = URL.createObjectURL(await m.crearPdf(d, centro));
      m.descargar(url, m.nombreArchivo(d.titulo, 'pdf'));
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch { toast('error', 'No se pudo crear el PDF. Inténtalo otra vez.'); } finally { setOcupado(false); }
  };
  return (
    <section aria-label={`Documento: ${d.titulo}`} className="flex min-w-0 flex-col gap-4 rounded-md border border-menta/40 bg-noche-2/80 p-4">
      <h4 className="m-0 text-base font-semibold">{d.titulo}</h4>
      {/* Arriba, para no tener que bajar un documento largo */}
      <div className="flex flex-wrap gap-2">
        <Boton variante="soft" tamano="sm" icono="download" className={TOQUE} ocupado={ocupado} onClick={() => void pdf()}>Descargar PDF</Boton>
        <Boton variante="ghost" tamano="sm" icono="copy" className={TOQUE} onClick={() => void copiar(d.contenido)}>Copiar texto</Boton>
      </div>
      <TextoIa t={d.contenido} />
    </section>
  );
}

const PROPORCION = { cuadrada: 'aspect-square', horizontal: 'aspect-3/2', vertical: 'aspect-2/3' } as const;
function Imagen({ t, i, eco }: { t: Turno; i: NonNullable<RespuestaEco['imagen']>; eco: ReturnType<typeof useEco> }) {
  if (t.imagen) return (
    <figure className="m-0 flex flex-col items-start gap-4">
      <img src={t.imagen} alt={i.descripcion.slice(0, 300)} className="h-auto max-h-96 max-w-full rounded-md" />
      <Boton variante="soft" tamano="sm" icono="download" className={TOQUE} onClick={() => void import('./documentoPdf').then((m) => m.descargar(t.imagen!, m.nombreArchivo(`imagen ${t.pregunta}`, /^data:image\/(\w+)/.exec(t.imagen!)?.[1]?.replace('jpeg', 'jpg') ?? 'jpg')))}>Descargar imagen</Boton>
    </figure>
  );
  if (t.fallaImagen) return (
    <div role="alert" className="flex flex-col items-start gap-2"><p className="m-0">{t.fallaImagen}</p><Boton tamano="sm" icono="rotate-ccw" className={TOQUE} onClick={() => eco.crearImagen(t)}>Reintentar</Boton></div>
  );
  return <div role="status" className="flex flex-col gap-2"><Skeleton className={`w-64 max-w-full ${PROPORCION[i.forma]}`} /><p className="m-0 text-xs text-muted-foreground">Creando la imagen. Puede tardar hasta un minuto.</p></div>;
}

const sitio = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

export function RespuestaIa({ t, r, eco }: { t: Turno; r: RespuestaEco; eco: ReturnType<typeof useEco> }) {
  return (
    <>
      {r.texto && <TextoIa t={r.texto} />}
      {r.documento && <Documento d={r.documento} />}
      {r.imagen && <Imagen t={t} i={r.imagen} eco={eco} />}
      {!!r.fuentes?.length && (
        <div className="flex flex-col">
          <p className="m-0 text-xs text-muted-foreground">Lo consultó en internet</p>
          <ul aria-label="Páginas consultadas" className="m-0 flex list-none flex-col gap-2 p-0">
            {r.fuentes.map((f) => <li key={f.url} className="min-w-0"><a href={f.url} target="_blank" rel="noopener noreferrer" className="inline-block max-w-full py-2 text-menta underline underline-offset-2 pointer-coarse:py-4">{f.titulo}<span className="text-muted-foreground"> · {sitio(f.url)}</span></a></li>)}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-xs text-muted-foreground">{r.resultado === 'respuesta' ? 'Lo hizo la IA. Puede equivocarse: revísalo antes de usarlo.' : 'Lo contestó la IA.'}</p>
        {r.texto && !r.documento && !r.imagen && <Boton variante="ghost" tamano="sm" icono="copy" className={TOQUE} onClick={() => void copiar(r.texto)}>Copiar</Boton>}
      </div>
    </>
  );
}
