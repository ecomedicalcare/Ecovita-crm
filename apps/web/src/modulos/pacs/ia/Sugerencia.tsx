import { useState } from 'react';
import { SECCIONES_INFORME, type SeccionInforme, type SugerenciaIaPacs, type TextosInforme } from '@ecovita/shared';
import { Boton, Icono, Modal, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';

/**
 * Borrador sugerido por la IA: las 4 secciones lado a lado con lo que hay escrito. Se puede usar cada sección por
 * separado o todas de una vez; las secciones vacías de la sugerencia no tocan lo escrito. Es un borrador: el médico
 * revisa y firma.
 */
const vacio = (h: string) => h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === '';
interface P { s: SugerenciaIaPacs; actuales: TextosInforme; onCerrar: () => void; aplicar: (k: SeccionInforme, html: string) => void }

export function Sugerencia({ s, actuales, onCerrar, aplicar }: P) {
  const [usadas, setUsadas] = useState<SeccionInforme[]>([]);
  const secs = SECCIONES_INFORME.filter((x) => !vacio(s.textos[x.k]));
  const usar = (k: SeccionInforme) => { aplicar(k, s.textos[k]); setUsadas((u) => [...new Set([...u, k])]); };
  const todo = () => { secs.forEach((x) => aplicar(x.k, s.textos[x.k])); toast('ok', 'Borrador aplicado: revísalo antes de firmar.'); onCerrar(); };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Borrador sugerido por la IA" subtitulo="Revisa y ajusta antes de firmar" icono="wand-sparkles" tamano="lg"
      pie={<><Boton variante="ghost" onClick={onCerrar}>{usadas.length ? 'Listo' : 'Descartar'}</Boton><Boton variante="primary" icono="check-check" disabled={!secs.length} onClick={todo}>Usar todo</Boton></>}>
      <div className="grid gap-4">
        <p className="m-0 flex items-center gap-2 text-xs text-muted-foreground [&>svg]:size-3.5"><Icono n="info" /> Al usar una sección se reemplaza lo que tiene escrito. Puedes deshacer con Ctrl+Z dentro del editor.</p>
        {secs.length ? secs.map((x) => (
          <section key={x.k} className={cn('grid gap-2 rounded-lg border border-border bg-muted p-4 transition-colors', usadas.includes(x.k) && 'border-ok/45')}>
            <header className="flex flex-wrap items-center gap-2"><h3 className="m-0 mr-auto text-sm font-bold">{x.t}</h3>{!vacio(actuales[x.k]) && !usadas.includes(x.k) && <Insignia tono="aviso">Reemplaza lo escrito</Insignia>}
              <Boton variante={usadas.includes(x.k) ? 'ok' : 'soft'} icono={usadas.includes(x.k) ? 'check' : 'arrow-down-to-line'} onClick={() => usar(x.k)}>{usadas.includes(x.k) ? 'Usada' : 'Usar'}</Boton></header>
            <div className="html-informe" dangerouslySetInnerHTML={{ __html: s.textos[x.k] }} />
          </section>
        )) : <p className="m-0 text-muted-foreground">La IA no devolvió contenido. Intenta de nuevo o agrega la indicación clínica.</p>}
      </div>
    </Modal>
  );
}
