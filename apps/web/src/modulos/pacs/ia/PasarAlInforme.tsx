import { useState } from 'react';
import { SECCIONES_INFORME, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { Alternar, Boton, Modal, Seleccion, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Diferencias } from './Diferencias';

/** Ronda 2 · Una respuesta del chat entra al informe como las sugerencias: primero se ve qué cambia y después se inserta. */
export interface Pase { html: string; seccion: SeccionInforme; modo: 'agregar' | 'reemplazar'; /** La respuesta quedó a medias. */ incompleta?: boolean }
export const tituloDe = (k: SeccionInforme) => SECCIONES_INFORME.find((x) => x.k === k)!.t;

export function PasarAlInforme({ pase, actuales, aplicar, onCerrar }: { pase: Pase; actuales: TextosInforme; aplicar: (k: SeccionInforme, html: string) => void; onCerrar: () => void }) {
  const [k, setK] = useState(pase.seccion), [modo, setModo] = useState(pase.modo), queda = modo === 'agregar' ? `${actuales[k] || ''}${pase.html}` : pase.html;
  return (
    <Modal abierto onCerrar={onCerrar} sinAvisoCambios titulo="Pasar al informe" subtitulo="Así quedaría la sección" icono="arrow-down-to-line" tamano="lg"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="arrow-down-to-line" onClick={() => { aplicar(k, queda); toast('ok', modo === 'agregar' ? `Agregado a ${tituloDe(k)}.` : `${tituloDe(k)}: texto reemplazado.`); onCerrar(); }}>{modo === 'agregar' ? 'Agregar' : 'Reemplazar'}</Boton></>}>
      <div className="grid grid-cols-1 gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <Seleccion className="min-w-48 flex-1" etiqueta="Sección" valor={k} onCambiar={(v) => setK(v as SeccionInforme)} opciones={SECCIONES_INFORME.map((x) => ({ valor: x.k, etiqueta: x.t }))} />
          <Alternar className="max-w-full *:shrink-0" etiqueta="Cómo entra" valor={modo} onCambiar={(v) => setModo(v as Pase['modo'])} opciones={[{ valor: 'agregar', etiqueta: 'Agregar al final' }, { valor: 'reemplazar', etiqueta: 'Reemplazar' }]} />
        </div>
        {pase.incompleta && <Aviso tono="aviso">Esta respuesta está incompleta. Léela bien antes de pasarla.</Aviso>}
        <section className="rounded-lg border border-border bg-muted p-4" aria-label="Cambios"><Diferencias antes={actuales[k]} despues={queda} /></section>
        <p className="m-0 text-xs text-muted-foreground">Tachado en rojo: lo que se quita. Subrayado en verde: lo que se agrega. Se deshace con Ctrl+Z.</p>
      </div>
    </Modal>
  );
}
