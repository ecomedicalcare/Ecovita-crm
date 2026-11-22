import { PAISES_DESTINO } from '@ecovita/shared';
import { Autocompletar, Bandera, CODIGOS_BANDERA, Icono, Interruptor, nombrePais } from '@/kit';
import { HojaSellada } from '../SelloApostilla';
import type { FormCert } from './estado';

/**
 * País de destino y apostilla (pedido de Carlos, 19-nov-2026; compactado el 22-nov). El país se busca en una lista corta
 * con su bandera (antes salía la lista nativa del navegador, enorme); se puede escribir cualquier otro. Al marcar «Se va a
 * apostillar» aparece una miniatura del certificado con el sello, para ver cómo quedará al volver del MIREX.
 */
interface Pais { codigo: string; nombre: string }
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
let PAISES: Pais[] | null = null;
/** Todos los países con bandera, en español; los destinos frecuentes del CRM van primero. */
function paises() {
  if (PAISES) return PAISES;
  const todos = CODIGOS_BANDERA.map((c) => ({ codigo: c, nombre: nombrePais(c) })).filter((p) => p.nombre && p.nombre !== p.codigo);
  const orden = new Map(PAISES_DESTINO.map((n, i) => [sinTildes(n), i]));
  PAISES = todos.sort((a, b) => (orden.get(sinTildes(a.nombre)) ?? 999) - (orden.get(sinTildes(b.nombre)) ?? 999) || a.nombre.localeCompare(b.nombre, 'es'));
  return PAISES;
}
export const codigoDePais = (nombre: string) => { const n = sinTildes(nombre); return n ? paises().find((p) => sinTildes(p.nombre) === n)?.codigo ?? null : null; };
const buscar = async (q: string) => { const n = sinTildes(q); return paises().filter((p) => sinTildes(p.nombre).includes(n)).slice(0, 8); };
const pintar = (p: Pais) => <span className="sw3-pais"><Bandera pais={p.codigo} /> {p.nombre}</span>;
const VACIO = () => <div className="sw3-ac-vacio">Se guardará tal como lo escribes</div>;

export function Destino({ f, poner, numero }: { f: FormCert; poner: (c: Partial<FormCert>) => void; numero?: string }) {
  const viaje = f.tipo === 'viaje', cod = codigoDePais(f.destino);
  return (
    <div className="sw3-section">
      <div className="sw3-legend"><Icono n={viaje ? 'plane' : 'globe'} /> {viaje ? 'Destino del viaje y apostilla' : 'Uso en el extranjero'} <small className="sw3-opc">(opcional)</small></div>
      <div className={`sw3-destino${f.apostillar ? ' is-apost' : ''}`}>
        <div className="sw3-fgroup">
          <label htmlFor="cert-destino">País de destino</label>
          <div className="sw3-buscar sw3-buscar--pais">{cod ? <Bandera pais={cod} /> : <Icono n="map-pin" />}
            <Autocompletar<Pais> id="cert-destino" texto={f.destino} onTexto={(t) => poner({ destino: t.slice(0, 80) })} buscar={buscar} minimo={1} espera={60}
              maxLength={80} placeholder="Ej.: España" pintar={pintar} vacio={VACIO} elegir={(p) => poner({ destino: p.nombre })} />
          </div>
        </div>
        <div className={`sw3-apost${f.apostillar ? ' is-on' : ''}`}>
          <Interruptor checked={f.apostillar} onChange={(e) => poner({ apostillar: e.target.checked })}
            etiqueta={<span className="sw3-opt"><b>Se va a apostillar</b><small>Se legaliza en el MIREX para que valga en {f.destino.trim() || 'el extranjero'}.</small></span>} />
          {f.apostillar && <div className="sw3-apost__prev"><HojaSellada estado="pendiente" numero={numero || 'CERT-…'} destino={f.destino.trim() || null} />
            <small>Al volver, sube el documento apostillado desde el detalle y envíalo al paciente.</small></div>}
        </div>
      </div>
    </div>
  );
}
