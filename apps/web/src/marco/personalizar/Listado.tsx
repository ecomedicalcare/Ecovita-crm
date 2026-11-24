import { LISTA_OPC, type ListasPz, type Preferencias } from '@ecovita/shared';
import { CampoSelect } from './Campos';

/** Pestaña «Página de listado»: cómo se ven todas las listas (filas por página, densidad, rayado, encabezado fijo, resaltado). */
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K]) => void }

export function Listado({ prefs, cambiar }: Props) {
  const l = prefs.listas, poner = (n: Partial<ListasPz>) => cambiar('listas', { ...l, ...n });
  const sw = (k: keyof ListasPz, t: string, d: string) => <label className="pz-sw"><span><b>{t}</b><small>{d}</small></span>
    <input type="checkbox" checked={!!l[k]} onChange={(e) => poner({ [k]: e.target.checked } as Partial<ListasPz>)} /><span className="pz-sw__t" aria-hidden="true" /></label>;
  const filas = l.densidad === 'compacta' ? 5 : l.densidad === 'comoda' ? 3 : 4;
  return (
    <div className="pz-graf">
      <div className="pz-grid">
        <CampoSelect etiqueta="Filas por página" valor={l.porPagina} opciones={LISTA_OPC.porPagina} onCambiar={(v) => poner({ porPagina: v })} />
        <CampoSelect etiqueta="Densidad de las filas" valor={l.densidad} opciones={LISTA_OPC.densidad} onCambiar={(v) => poner({ densidad: v })} />
      </div>
      <div className="pz-graf__dos">
        <div className="pz-tema">{sw('rayado', 'Filas rayadas', 'Una fila sí y otra no con un tono suave')}{sw('cabeceraFija', 'Encabezado fijo', 'Los títulos de las columnas quedan arriba al bajar')}
          {sw('resaltar', 'Resaltar al pasar', 'La fila se ilumina al pasar el ratón')}</div>
        <figure className={`pz-lst is-${l.densidad}${l.rayado ? ' is-raya' : ''}`} aria-label="Vista previa de una lista">
          <div className="pz-lst__cab"><span>Paciente</span><span>Estudio</span><span>Fecha</span></div>
          {Array.from({ length: filas }, (_, i) => <div key={i} className="pz-lst__f"><span><i /></span><span><i /></span><span><i /></span></div>)}
        </figure>
      </div>
      <p className="pz-nota">«Filas por página» se usa en las listas que dejan elegir cuántas filas ver (p. ej. Ítems); las demás conservan la suya.</p>
    </div>
  );
}
