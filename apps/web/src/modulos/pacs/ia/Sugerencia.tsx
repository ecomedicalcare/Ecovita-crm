import { useState } from 'react';
import { SECCIONES_INFORME, type SeccionInforme, type SugerenciaIaPacs, type TextosInforme } from '@ecovita/shared';
import { Boton, Icono, Modal, toast } from '@/kit';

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
    <Modal abierto onCerrar={onCerrar} titulo="Borrador sugerido por la IA" subtitulo="Revisa y ajusta antes de firmar" icono="wand-sparkles" tamano="lg" acento="#0891b2"
      pie={<><Boton variante="ghost" onClick={onCerrar}>{usadas.length ? 'Listo' : 'Descartar'}</Boton><Boton variante="primary" icono="check-check" disabled={!secs.length} onClick={todo}>Usar todo</Boton></>}>
      <div className="ck-apilado pxia-sug">
        <p className="ck-hint"><Icono n="info" /> Al usar una sección se reemplaza lo que tiene escrito. Puedes deshacer con Ctrl+Z dentro del editor.</p>
        {secs.length ? secs.map((x) => (
          <section key={x.k} className={`pxia-sug__sec${usadas.includes(x.k) ? ' is-usada' : ''}`}>
            <header><h3>{x.t}</h3>{!vacio(actuales[x.k]) && !usadas.includes(x.k) && <span className="ck-tag ck-tag--warn">Reemplaza lo escrito</span>}
              <Boton variante={usadas.includes(x.k) ? 'ok' : 'soft'} icono={usadas.includes(x.k) ? 'check' : 'arrow-down-to-line'} onClick={() => usar(x.k)}>{usadas.includes(x.k) ? 'Usada' : 'Usar'}</Boton></header>
            <div className="pxia-html" dangerouslySetInnerHTML={{ __html: s.textos[x.k] }} />
          </section>
        )) : <p className="ck-muted">La IA no devolvió contenido. Intenta de nuevo o agrega la indicación clínica.</p>}
      </div>
    </Modal>
  );
}
