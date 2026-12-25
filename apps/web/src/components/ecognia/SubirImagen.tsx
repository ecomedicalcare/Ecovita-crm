import { useRef, useState } from 'react';
import { Icono, Modal, confirmar, toast } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { urlArchivo } from '@/lib/archivos';
import { cn } from '@/lib/utils';
import { TIPOS_IMAGEN, prepararImagen, type FormaImagen } from './imagenLocal';

/**
 * Foto, firma o sello de una persona (lim-5): vista previa, «Cambiar» y «Quitar». Al elegir el archivo se recorta y se
 * achica en el navegador (imagenLocal.ts) y se muestra cómo quedará antes de guardarla. Sin permiso, solo se ve.
 */
const MARCO: Record<FormaImagen, string> = {
  foto: 'size-28 rounded-full',
  firma: 'h-24 w-full max-w-72 rounded-lg',
  sello: 'size-28 rounded-lg',
};
const NOMBRE: Record<FormaImagen, string> = { foto: 'foto', firma: 'firma', sello: 'sello' };

export function SubirImagen({
  forma,
  ruta,
  titulo,
  ayuda,
  editable = true,
  circular,
  guardar,
}: {
  forma: FormaImagen;
  ruta: string | null;
  titulo: string;
  ayuda?: string;
  editable?: boolean;
  /** Sello circular: la vista previa lo muestra redondo. */
  circular?: boolean;
  /** Sube (b64) o quita (''); devuelve el mensaje para el aviso. La pantalla vuelve a pedir sus datos. */
  guardar: (b64: string) => Promise<{ mensaje: string }>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [rota, setRota] = useState(false);
  const src = ruta && !rota ? urlArchivo(ruta) : null;
  const nombre = NOMBRE[forma];
  const tipo = forma === 'foto' ? 'image/jpeg' : 'image/png';

  const elegir = async (f: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!f) return;
    try {
      setPrevia(await prepararImagen(f, forma));
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };
  const enviar = async (b64: string) => {
    setOcupado(true);
    try {
      const r = await guardar(b64);
      toast('ok', r.mensaje);
      setPrevia(null);
      setRota(false);
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  const quitar = async () => {
    const r = await confirmar({
      title: `¿Quitar la ${nombre === 'sello' ? 'imagen del sello' : nombre}?`,
      text: 'Los documentos nuevos saldrán sin ella. Puedes subir otra cuando quieras.',
      confirmButtonText: 'Quitar',
      confirmButtonColor: '#ef4444',
    });
    if (r.isConfirmed) await enviar('');
  };
  const marco = cn(
    'grid flex-none place-items-center overflow-hidden border border-border bg-muted text-muted-foreground',
    MARCO[forma],
    circular && 'rounded-full',
  );

  return (
    <div className="grid min-w-0 content-start gap-2">
      <span className="text-xs font-bold tracking-wide">{titulo}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <div className={marco}>
          {src ? (
            <img
              src={src}
              alt={titulo}
              onError={() => setRota(true)}
              className={cn('size-full', forma === 'foto' ? 'object-cover' : 'object-contain p-1')}
            />
          ) : (
            <Icono n={forma === 'foto' ? 'user-round' : forma === 'firma' ? 'signature' : 'stamp'} className="size-8" />
          )}
        </div>
        {editable && (
          <div className="grid min-w-0 flex-1 basis-40 gap-1.5">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => input.current?.click()}
                disabled={ocupado}
                aria-label={`${ruta ? 'Cambiar' : 'Subir'} ${titulo.toLowerCase()}`}
              >
                <Icono n="upload" /> {ruta ? 'Cambiar' : 'Subir'}
              </Button>
              {ruta && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void quitar()}
                  disabled={ocupado}
                  className="text-destructive-texto"
                >
                  <Icono n="trash-2" /> Quitar
                </Button>
              )}
            </div>
            {ayuda && <p className="m-0 text-xs text-muted-foreground">{ayuda}</p>}
            <input
              ref={input}
              type="file"
              hidden
              accept={TIPOS_IMAGEN}
              aria-label={`Elegir ${nombre}`}
              onChange={(e) => void elegir(e.target.files?.[0])}
            />
          </div>
        )}
      </div>
      <Modal
        abierto={!!previa}
        onCerrar={() => !ocupado && setPrevia(null)}
        titulo={`Así quedará la ${nombre === 'sello' ? 'imagen del sello' : nombre}`}
        icono="image"
        tamano="sm"
        pie={
          <>
            <Button variant="outline" onClick={() => setPrevia(null)} disabled={ocupado}>
              Cancelar
            </Button>
            <Button onClick={() => previa && void enviar(previa)} disabled={ocupado}>
              {ocupado ? <Spinner /> : <Icono n="check" />} Guardar
            </Button>
          </>
        }
      >
        <div className="grid justify-items-center gap-3">
          {previa && (
            <div className={cn(marco, forma === 'foto' ? 'size-48' : forma === 'sello' ? 'size-48' : 'h-32 max-w-96')}>
              <img
                src={`data:${tipo};base64,${previa}`}
                alt="Vista previa"
                className={cn('size-full', forma === 'foto' ? 'object-cover' : 'object-contain p-1')}
              />
            </div>
          )}
          <p className="m-0 text-center text-sm text-muted-foreground">
            {forma === 'foto'
              ? 'Se recortó al centro en forma cuadrada.'
              : 'Se achicó para los documentos; el fondo transparente se conserva.'}
          </p>
        </div>
      </Modal>
    </div>
  );
}
