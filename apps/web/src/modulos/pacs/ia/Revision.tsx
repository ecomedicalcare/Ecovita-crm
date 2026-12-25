import { useState } from 'react';
import { SECCIONES_INFORME, TIPOS_OBS_IA, aplicarCambioIa, type RevisionIaPacs, type SeccionInforme, type TipoObsIa } from '@ecovita/shared';
import { Boton, Icono, Modal, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import type { SeccionRef } from '../hoja/tipos';

/**
 * ia-inf-2 · «Revisar»: las observaciones de la IA sobre lo escrito (lado, medidas, seguimiento, contradicciones,
 * ortografía). Las que traen un cambio exacto se aplican de a una con «Aplicar» (se ve antes: lo de ahora tachado y lo
 * nuevo al lado); las demás llevan a la sección para corregirla a mano. Nada cambia solo.
 */
const TONO: Record<TipoObsIa, Tono> = { lado: 'peligro', medida: 'peligro', contradiccion: 'peligro', seguimiento: 'aviso', ortografia: 'info', otro: 'neutro' };
const titulo = (k: SeccionInforme) => SECCIONES_INFORME.find((x) => x.k === k)?.t ?? k;
interface P { r: RevisionIaPacs; editores: Partial<Record<SeccionInforme, SeccionRef | null>>; onCerrar: () => void; alCambiar: () => void }

export function Revision({ r, editores, onCerrar, alCambiar }: P) {
  const [hechas, setHechas] = useState<number[]>([]);
  const aplicar = (i: number) => {
    const o = r.observaciones[i]!, ed = editores[o.seccion];
    const nuevo = ed ? aplicarCambioIa(ed.html(), o.buscar, o.reemplazar) : null;
    if (!ed || nuevo === null) { toast('warn', 'Ese texto ya cambió o está partido en el informe: corrígelo a mano.'); ed?.foco(); return; }
    ed.cargar(nuevo); alCambiar(); setHechas((h) => [...h, i]);
  };
  const ir = (k: SeccionInforme) => { onCerrar(); editores[k]?.foco(); };
  const n = r.observaciones.length;
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Revisión de la IA" subtitulo={n ? `${n} ${n === 1 ? 'observación' : 'observaciones'} sobre lo escrito` : 'Sin observaciones'} icono="list-checks" tamano="lg"
      pie={<Boton variante="primary" onClick={onCerrar}>Listo</Boton>}>
      <div className="grid gap-4">
        {n ? <p className="m-0 flex items-start gap-2 text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="info" /><span>La IA puede equivocarse: aplica solo lo que compartas. Cada cambio se deshace con Ctrl+Z en el informe.</span></p>
          : <p className="m-0 flex items-center gap-2 text-sm [&>svg]:size-4 [&>svg]:text-ok-texto"><Icono n="badge-check" />La IA no encontró problemas de lado, medidas, seguimiento ni ortografía. Igual revísalo antes de firmar.</p>}
        {r.observaciones.map((o, i) => {
          const h = hechas.includes(i);
          return (
            <section key={i} className={cn('grid gap-2 rounded-lg border border-border bg-muted p-4 transition-colors', h && 'border-ok/45')}>
              <header className="flex flex-wrap items-center gap-2">
                <Insignia tono={TONO[o.tipo]}>{TIPOS_OBS_IA[o.tipo]}</Insignia>
                <small className="mr-auto text-xs text-muted-foreground">{titulo(o.seccion)}</small>
                {o.buscar ? <Boton variante={h ? 'ok' : 'soft'} icono={h ? 'check' : 'wand-sparkles'} disabled={h} onClick={() => aplicar(i)}>{h ? 'Aplicado' : 'Aplicar'}</Boton>
                  : <Boton variante="ghost" icono="pen-line" onClick={() => ir(o.seccion)}>Ir a la sección</Boton>}
              </header>
              <p className="m-0 text-sm">{o.texto}</p>
              {o.buscar && <p className="m-0 flex flex-wrap items-center gap-2 text-sm [&>svg]:size-3.5 [&>svg]:text-muted-foreground">
                <del className="rounded-sm bg-destructive/10 px-1 text-destructive-texto">{o.buscar}</del><Icono n="arrow-right" />
                <ins className="rounded-sm bg-ok/10 px-1 text-ok-texto underline decoration-ok/45">{o.reemplazar || '(quitar)'}</ins></p>}
            </section>
          );
        })}
      </div>
    </Modal>
  );
}
