import { Boton, Icono, Panel, TITULO_SECCION } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { FilaPapelera } from './datos';
import { plazo, TONO_PLAZO } from './plazo';

/** Un dato del panel: rótulo arriba y valor abajo, en una cajita gris (igual que la ficha de Vademécum). */
const DATO = 'flex flex-col gap-1 rounded-md bg-muted p-2 text-sm [&>span]:text-xs [&>span]:text-muted-foreground [&>b]:font-semibold';
/** Cuadro de aviso dentro del panel: borde y fondo del tono, ícono al inicio. */
const CUADRO = 'm-0 flex gap-2 rounded-lg border p-4 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';

/**
 * «Ver» de la Papelera (boceto pap-0, plan §3): el panel lateral del kit en solo lectura. Dice qué era, quién lo borró,
 * cuándo y por qué, cuánto le queda, qué vuelve con él al restaurar y si choca con algo activo. Un documento clínico
 * lleva la marca «En la papelera» y no se imprime ni se envía desde aquí.
 */
export function PanelVerPapelera({ fila: f, onCerrar, onRestaurar, onBorrar }: {
  fila: FilaPapelera | null; onCerrar: () => void; onRestaurar: (f: FilaPapelera) => void; onBorrar: (f: FilaPapelera) => void;
}) {
  const p = f ? plazo(f) : null;
  return (
    <Panel abierto={!!f} onCerrar={onCerrar} antetitulo={f ? `Papelera · ${f.tipo}` : 'Papelera'} iconoAntetitulo="trash-2" nombre={f?.titulo ?? ''}
      meta={f && <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><Insignia tono="peligro" icono="trash-2">En la papelera</Insignia>
        {f.protegido && <Insignia tono="info" icono="lock">Expediente clínico</Insignia>}<span>{f.codigo}</span></span>}
      pie={f && <>
        <Boton variante="primary" icono="rotate-ccw" onClick={() => onRestaurar(f)} disabled={!!f.choque}>Restaurar</Boton>
        {!f.protegido && <Boton variante="danger-ghost" icono="trash-2" onClick={() => onBorrar(f)}>Borrar para siempre</Boton>}
      </>}>
      {f && p && (
        <div className="flex flex-col gap-6">
          {f.choque && <p className={`${CUADRO} border-destructive/40 bg-destructive/8 text-destructive-texto`}><Icono n="triangle-alert" />
            <span><b>No se puede restaurar todavía.</b> {f.choque}. Revisa el activo: si es el mismo, quédate con uno; si son distintos, corrige el dato y vuelve a intentarlo.</span></p>}
          {f.mio && !f.choque && <p className={`${CUADRO} border-primary/40 bg-primary/6`}><Icono n="undo-2" />
            <span>Lo borraste tú hace menos de 24 horas: puedes restaurarlo aunque no tengas permisos de papelera.</span></p>}
          <section className="flex flex-col gap-2">
            <h4 className={TITULO_SECCION}><Icono n="info" /> Qué era</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className={DATO}><span>Tipo</span><b>{f.tipo}</b></div>
              <div className={DATO}><span>Código</span><b>{f.codigo}</b></div>
              {f.paciente && <div className={DATO}><span>Paciente</span><b>{f.paciente}</b></div>}
            </div>
          </section>
          <section className="flex flex-col gap-2">
            <h4 className={TITULO_SECCION}><Icono n="trash-2" /> Cuándo y por qué</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className={DATO}><span>Lo borró</span><b>{f.por}</b></div>
              <div className={DATO}><span>Cuándo</span><b>{f.cuando}</b></div>
              <div className={`${DATO} sm:col-span-2`}><span>Motivo</span><b>{f.motivo || 'No se anotó motivo'}</b></div>
            </div>
          </section>
          <section className="flex flex-col gap-2">
            <h4 className={TITULO_SECCION}><Icono n="hourglass" /> Plazo</h4>
            <p className="m-0 flex flex-wrap items-center gap-2 text-sm"><Insignia tono={TONO_PLAZO[p.tono]} icono={f.protegido ? 'archive' : 'hourglass'}>{p.texto}</Insignia>
              {f.protegido ? 'Al vencer sale de la lista, pero se conserva el plazo que pide la ley. No se puede borrar para siempre.'
                : 'Al vencer se borra para siempre, con sus archivos, y queda anotado en la bitácora.'}</p>
          </section>
          {f.arrastra && <section className="flex flex-col gap-2">
            <h4 className={TITULO_SECCION}><Icono n="layers" /> Vuelve con él</h4>
            <p className="m-0 text-sm">Al restaurarlo vuelven también: <b>{f.arrastra}</b>.</p>
          </section>}
        </div>
      )}
    </Panel>
  );
}
