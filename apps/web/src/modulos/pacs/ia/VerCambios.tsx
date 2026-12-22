import { useState } from 'react';
import { SECCIONES_INFORME, diffTexto, hayCambios, textoPlanoIa, type SeccionInforme, type SugerenciaIaPacs, type TextosInforme } from '@ecovita/shared';
import { Alternar, Boton, Icono, Modal, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { Diferencias } from './Diferencias';

/**
 * ia-inf-2 (plan-informe-pacs §C1): lo que propone la IA nunca entra solo al informe. Se ve primero, sección por
 * sección, como «Cambios» (lo escrito contra la propuesta) o como «Propuesta» (cómo quedaría, con sus campos en ámbar), y
 * solo entra con «Insertar». Las secciones sin cambios no se muestran. Es un borrador: el médico revisa y firma.
 */
const vacio = (h: string) => textoPlanoIa(h) === '';
/** En «Propuesta», cada campo se ve en ámbar con su texto («___ mm»), como en la hoja. */
const AMBAR = 'rounded-sm border border-aviso/30 bg-aviso/10 px-1 font-semibold text-aviso-texto';
const conCampos = (h: string) => h.replace(/<span\b([^>]*\bdata-campo="[^"]*"[^>]*)>/gi, `<span$1 class="${AMBAR}">`);
interface P { s: SugerenciaIaPacs; actuales: TextosInforme; onCerrar: () => void; aplicar: (k: SeccionInforme, html: string) => void }

export function VerCambios({ s, actuales, onCerrar, aplicar }: P) {
  const [vista, setVista] = useState('cambios'), [usadas, setUsadas] = useState<SeccionInforme[]>([]);
  const secs = SECCIONES_INFORME.filter((x) => !vacio(s.textos[x.k]) && hayCambios(diffTexto(textoPlanoIa(actuales[x.k]), textoPlanoIa(s.textos[x.k]))));
  const campos = SECCIONES_INFORME.reduce((n, x) => n + (s.textos[x.k].match(/data-campo=/g)?.length ?? 0), 0);
  const usar = (k: SeccionInforme) => { aplicar(k, s.textos[k]); setUsadas((u) => [...new Set([...u, k])]); };
  const todo = () => { secs.filter((x) => !usadas.includes(x.k)).forEach((x) => aplicar(x.k, s.textos[x.k])); toast('ok', campos ? `Insertado. Llena los ${campos} campos en ámbar (Tab) y revisa antes de firmar.` : 'Insertado: revísalo antes de firmar.'); onCerrar(); };
  const faltan = secs.filter((x) => !usadas.includes(x.k)).length;
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Ver cambios" subtitulo="Lo que propone la IA, antes de insertarlo" icono="wand-sparkles" tamano="lg"
      pie={<><Boton variante="ghost" onClick={onCerrar}>{usadas.length ? 'Listo' : 'Descartar'}</Boton>
        <Boton variante="primary" icono="arrow-down-to-line" disabled={!faltan} onClick={todo}>{usadas.length ? 'Insertar el resto' : 'Insertar en el informe'}</Boton></>}>
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Alternar etiqueta="Vista" valor={vista} onCambiar={setVista} opciones={[{ valor: 'cambios', etiqueta: 'Cambios', icono: 'git-compare-arrows' }, { valor: 'propuesta', etiqueta: 'Propuesta', icono: 'file-text' }]} />
          {campos > 0 && <Insignia tono="aviso">{campos} {campos === 1 ? 'campo por llenar' : 'campos por llenar'}</Insignia>}
        </div>
        {!!s.fuentes?.length && <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-muted-foreground [&>svg]:size-3.5"><Icono n="book-open" />Consultó:
          {s.fuentes.map((f) => <Insignia key={f.ref} tono="info">{f.fuente}</Insignia>)}</p>}
        <p className="m-0 flex items-start gap-2 text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="info" />
          {vista === 'cambios' ? <span>Tachado en rojo: lo que se quita. Subrayado en verde: lo que se agrega. Insertar reemplaza la sección; se deshace con Ctrl+Z.</span>
            : <span>Las medidas que la IA no inventó quedan como campos en ámbar para llenarlas con Tab.</span>}</p>
        {secs.length ? secs.map((x) => {
          const u = usadas.includes(x.k);
          return (
            <section key={x.k} className={cn('grid gap-2 rounded-lg border border-border bg-muted p-4 transition-colors', u && 'border-ok/45')}>
              <header className="flex flex-wrap items-center gap-2">
                <h3 className="m-0 mr-auto text-sm font-bold">{x.t}</h3>
                {!u && (vacio(actuales[x.k]) ? <Insignia tono="info">Sección vacía</Insignia> : <Insignia tono="aviso">Reemplaza lo escrito</Insignia>)}
                <Boton variante={u ? 'ok' : 'soft'} icono={u ? 'check' : 'arrow-down-to-line'} disabled={u} onClick={() => usar(x.k)}>{u ? 'Insertada' : 'Insertar'}</Boton>
              </header>
              {vista === 'cambios' ? <Diferencias antes={actuales[x.k]} despues={s.textos[x.k]} /> : <div className="html-informe" dangerouslySetInnerHTML={{ __html: conCampos(s.textos[x.k]) }} />}
            </section>
          );
        }) : <p className="m-0 text-muted-foreground">La propuesta no cambia nada de lo escrito. Agrega más detalle al pedido o a la indicación e intenta de nuevo.</p>}
      </div>
    </Modal>
  );
}
