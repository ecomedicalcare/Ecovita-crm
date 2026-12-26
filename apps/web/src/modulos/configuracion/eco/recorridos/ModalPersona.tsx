import { cuentaDe, type PersonaRecorridos, type RecorridoDePersona } from '@ecovita/shared';
import { Boton, Modal } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Progress } from '@/components/ui/progress';
import { ESTADO, cuando, rolDe, tituloDe } from './comun';

const PESO: Record<RecorridoDePersona['estado'], number> = { a_medias: 1, sin_ver: 2, terminado: 3 };
const detalle = (r: RecorridoDePersona) => [
  r.estado === 'a_medias' ? `Vio ${r.paso} de ${r.total} partes, ${cuando(r.fecha)}` : r.estado === 'terminado' ? (r.de_equipo ? `Visto antes en su equipo, sumado el ${cuando(r.fecha)}` : cuando(r.fecha)) : '',
  r.sirvio === null ? '' : r.sirvio ? 'Le sirvió' : 'No le sirvió'].filter(Boolean).join(' · ');

/** Lo que una persona ha visto y lo que le falta: primero los obligatorios pendientes. */
export function ModalPersona({ p, onCerrar }: { p: PersonaRecorridos; onCerrar: () => void }) {
  const c = cuentaDe(p), urge = (r: RecorridoDePersona) => (r.obligatorio && r.estado !== 'terminado' ? 0 : PESO[r.estado]);
  const lista = [...p.recorridos].sort((a, b) => urge(a) - urge(b) || tituloDe(a.clave).localeCompare(tituloDe(b.clave), 'es'));
  return (
    <Modal abierto onCerrar={onCerrar} titulo={p.nombre} icono="compass" pie={<Boton onClick={onCerrar}>Cerrar</Boton>}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="m-0 text-sm">{rolDe(p)}. Terminó {c.hechos} de {c.tocan} recorridos ({c.pct} %){c.faltan ? ` y le ${c.faltan === 1 ? 'falta 1 obligatorio' : `faltan ${c.faltan} obligatorios`}` : ''}.</p>
          <Progress aria-hidden="true" className="h-1" value={c.pct} />
        </div>
        <ul aria-label={`Recorridos de ${p.nombre}`} className="m-0 flex list-none flex-col divide-y divide-border p-0">
          {lista.map((r) => (
            <li key={r.clave} className="flex flex-wrap items-center gap-2 py-2 first:pt-0">
              <span className="min-w-0 flex-1 basis-40"><span className="block text-sm font-medium break-words">{tituloDe(r.clave)}</span>{detalle(r) && <span className="block text-xs text-muted-foreground">{detalle(r)}</span>}</span>
              <span className="ml-auto flex flex-wrap justify-end gap-2">
                {r.obligatorio && r.estado !== 'terminado' && <Insignia tono="aviso">Obligatorio</Insignia>}
                <Insignia tono={ESTADO[r.estado][1]}>{ESTADO[r.estado][0]}</Insignia>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
