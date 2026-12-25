import { PAISES_DESTINO } from '@ecovita/shared';
import { Bandera, CampoBuscar, CODIGOS_BANDERA, Interruptor, nombrePais } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { HojaSellada } from '../SelloApostilla';
import type { FormCert } from './estado';
import { ConDetalle } from './piezas';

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
const pintar = (p: Pais) => <span className="flex items-center gap-2"><Bandera pais={p.codigo} /> {p.nombre}</span>;
const VACIO = () => 'Se guardará tal como lo escribes';

export function Destino({ f, poner, numero }: { f: FormCert; poner: (c: Partial<FormCert>) => void; numero?: string }) {
  const viaje = f.tipo === 'viaje', cod = codigoDePais(f.destino);
  return (
    <SeccionPanel titulo={viaje ? 'Destino del viaje y apostilla' : 'Uso en el extranjero'} icono={viaje ? 'plane' : 'globe'}>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <CampoBuscar<Pais> etiqueta="País de destino (opcional)" icono={cod ? <Bandera pais={cod} tamano="sm" /> : 'map-pin'} texto={f.destino} onTexto={(t) => poner({ destino: t.slice(0, 80) })} buscar={buscar} minimo={1} espera={60}
          maxLength={80} placeholder="Ej.: España" pintar={pintar} vacio={VACIO} elegir={(p) => poner({ destino: p.nombre })} />
        <div className="grid min-w-0 gap-4">
          <Interruptor checked={f.apostillar} onChange={(e) => poner({ apostillar: e.target.checked })}
            etiqueta={<ConDetalle titulo="Se va a apostillar">Se legaliza en el MIREX para que valga en {f.destino.trim() || 'el extranjero'}.</ConDetalle>} />
          {f.apostillar && <div className="flex min-w-0 items-center gap-4">
            <div className="h-25 w-19 flex-none"><div className="origin-top-left scale-50"><HojaSellada estado="pendiente" numero={numero || 'CERT-…'} destino={f.destino.trim() || null} /></div></div>
            <p className="m-0 min-w-0 text-xs text-muted-foreground">Al volver, sube el documento apostillado desde el detalle y envíalo al paciente.</p></div>}
        </div>
      </div>
    </SeccionPanel>
  );
}
