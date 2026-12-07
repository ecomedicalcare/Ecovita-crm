import { LISTA_OPC, type ListasPz, type Preferencias } from '@ecovita/shared';
import { CampoSelect, FilaInterruptor } from './Campos';
import { Grilla, Nota } from './piezas';

/** Pestaña «Página de listado»: cómo se ven todas las listas (filas por página, densidad, rayado, encabezado fijo, resaltado). */
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K]) => void }

export function Listado({ prefs, cambiar }: Props) {
  const l = prefs.listas, poner = (n: Partial<ListasPz>) => cambiar('listas', { ...l, ...n });
  const sw = (k: keyof ListasPz, t: string, d: string) => <FilaInterruptor titulo={t} detalle={d} activo={!!l[k]} onCambiar={(v) => poner({ [k]: v } as Partial<ListasPz>)} />;
  const filas = l.densidad === 'compacta' ? 5 : l.densidad === 'comoda' ? 3 : 4, py = l.densidad === 'compacta' ? 'py-1.5' : l.densidad === 'comoda' ? 'py-3.5' : 'py-2.5';
  return (
    <div className="flex flex-col gap-4">
      <Grilla>
        <CampoSelect etiqueta="Filas por página" valor={l.porPagina} opciones={LISTA_OPC.porPagina} onCambiar={(v) => poner({ porPagina: v })} />
        <CampoSelect etiqueta="Densidad de las filas" valor={l.densidad} opciones={LISTA_OPC.densidad} onCambiar={(v) => poner({ densidad: v })} />
      </Grilla>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">{sw('rayado', 'Filas rayadas', 'Una fila sí y otra no con un tono suave')}{sw('cabeceraFija', 'Encabezado fijo', 'Los títulos de las columnas quedan arriba al bajar')}
          <div className="pointer-coarse:hidden">{sw('resaltar', 'Resaltar al señalar', 'La fila se ilumina al señalarla con el mouse')}</div></div>
        <figure className="m-0 overflow-hidden rounded-2xl border border-border bg-card text-2xs" aria-label="Vista previa de una lista">
          <div className="grid grid-cols-3 gap-2.5 bg-muted px-3 py-2 font-extrabold tracking-wider text-muted-foreground uppercase"><span>Paciente</span><span>Estudio</span><span>Fecha</span></div>
          {Array.from({ length: filas }, (_, i) => <div key={i} className={`grid grid-cols-3 gap-2.5 border-t border-border px-3 ${py} ${l.rayado ? 'odd:bg-primary/5' : ''}`}>{[0, 1, 2].map((c) => <i key={c} className="block h-2 rounded-full bg-border" />)}</div>)}
        </figure>
      </div>
      <Nota>«Filas por página» se usa en las listas que dejan elegir cuántas filas ver (p. ej. Ítems); las demás conservan la suya.</Nota>
    </div>
  );
}
