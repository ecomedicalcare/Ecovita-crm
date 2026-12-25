import { useMemo, useState } from 'react';
import {
  datosVistaCorreo,
  anexoEjemplo,
  dibujarCorreo,
  type CorreoPlantilla,
  type DefCorreo,
  type MarcaCorreo,
} from '@ecovita/shared';
import { Alternar, Icono } from '@/kit';
import { cn } from '@/lib/utils';

/**
 * Vista previa del correo (doc-5a): el mismo dibujante que usa la API al enviar, con datos ficticios del paciente y los
 * datos reales de la clínica. En escritorio a lo ancho y en un celular de 375 px. Debajo, el WhatsApp y el SMS.
 */
const VISTAS = [
  { valor: 'escritorio', etiqueta: 'Escritorio', icono: 'monitor' },
  { valor: 'celular', etiqueta: 'Celular', icono: 'smartphone' },
];

function Mensaje({ titulo, icono, texto, limite }: { titulo: string; icono: string; texto: string; limite?: number }) {
  const largo = texto.length,
    pasa = !!limite && largo > limite;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-2 font-semibold">
          <Icono n={icono} /> {titulo}
        </span>
        {limite && (
          <span className={cn('text-muted-foreground tabular-nums', pasa && 'text-destructive')}>
            {largo} / {limite}
            {pasa ? ' · irá en varios SMS' : ''}
          </span>
        )}
      </div>
      <p className="m-0 rounded-md border border-border bg-muted p-4 text-sm break-words whitespace-pre-wrap">
        {texto || 'Sin mensaje: se manda el texto de hoy.'}
      </p>
    </div>
  );
}

export function VistaCorreo({
  def,
  contenido,
  marca,
}: {
  def: DefCorreo;
  contenido: CorreoPlantilla;
  marca: MarcaCorreo;
}) {
  const [vista, setVista] = useState('escritorio');
  const c = useMemo(
    () => dibujarCorreo(def, contenido, datosVistaCorreo(def, marca), { marca, anexo: anexoEjemplo(def.clave) }),
    [def, contenido, marca],
  );
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="m-0 text-sm font-semibold">Vista previa</h3>
          <p className="m-0 text-sm text-muted-foreground">Paciente y números ficticios; la clínica, la real.</p>
        </div>
        <Alternar etiqueta="Ver en" opciones={VISTAS} valor={vista} onCambiar={setVista} />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 items-start gap-2 rounded-md border border-border p-2 text-sm">
          <Icono n="mail" className="mt-1 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-words">
            <span className="text-muted-foreground">Asunto: </span>
            <b>{c.asunto || 'Sin asunto'}</b>
          </span>
        </div>
        <iframe
          title="Vista previa del correo"
          sandbox=""
          srcDoc={c.html}
          className={cn(
            'h-160 w-full rounded-md border border-border bg-white',
            vista === 'celular' && 'mx-auto max-w-movil',
          )}
        />
        {contenido.adjunto && (
          <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground">
            <Icono n="paperclip" /> {def.adjunto === 'siempre' ? 'Lleva el PDF adjunto siempre.' : 'Lleva el PDF adjunto.'}
          </p>
        )}
      </div>
      {def.whatsapp !== false && <Mensaje titulo="WhatsApp" icono="message-circle" texto={c.whatsapp} />}
      {def.sms && <Mensaje titulo="SMS" icono="smartphone" texto={c.sms} limite={160} />}
    </div>
  );
}
