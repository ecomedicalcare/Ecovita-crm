import { useState } from 'react';
import { NOMBRE_PUBLICO, PUBLICOS_GLOBO, cuentaDe, type PanelRecorridos } from '@ecovita/shared';
import { Boton, Buscador, Celda, Seleccion, Tabla, toast } from '@/kit';
import { CeldaAcciones, CeldaPrincipal, Fila, Lista } from '@/kit/Lista';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { Progress } from '@/components/ui/progress';
import { useVista } from '@/lib/consulta';
import * as api from '../api';
import { usePaginas } from '../comun';
import { cuando, llano, rolDe } from './comun';
import { bajarCsv } from './csv';

const FALTA = [{ valor: '', etiqueta: 'Con y sin pendientes' }, { valor: 'faltan', etiqueta: 'Le faltan obligatorios' }, { valor: 'nada', etiqueta: 'No han empezado' }, { valor: 'todo', etiqueta: 'Los terminaron todos' }];

/** Cada persona con lo que lleva de los recorridos que le tocan, y si le falta alguno obligatorio. */
export function Personas({ d, onVer }: { d: PanelRecorridos; onVer: (id: number) => void }) {
  const [f, setF] = useVista('eco-recorridos', { q: '', panel: '', falta: '' }), [ocupado, setOcupado] = useState(false);
  const { q, panel, falta } = f, poner = (x: Partial<typeof f>) => setF((y) => ({ ...y, ...x }));
  const todas = d.personas.map((p) => ({ p, c: cuentaDe(p) }));
  const lista = todas.filter(({ p, c }) => llano(p.nombre).includes(llano(q.trim())) && (!panel || (p.publico ?? 'general') === panel)
    && (!falta || (falta === 'faltan' ? c.faltan > 0 : falta === 'nada' ? !p.recorridos.some((r) => r.estado !== 'sin_ver') : c.tocan > 0 && c.hechos === c.tocan)));
  const { filas, pie } = usePaginas(lista), prom = lista.length ? Math.round(lista.reduce((s, x) => s + x.c.pct, 0) / lista.length) : 0;
  const exportar = async () => {
    setOcupado(true);
    // Sale lo mismo que se ve, con los filtros puestos
    try { const r = await api.exportarRecorridos(), ids = new Set(lista.map((x) => x.p.id)); bajarCsv({ ...r, personas: r.personas.filter((p) => ids.has(p.id)) }); toast('ok', 'Archivo descargado.'); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <section aria-labelledby="rec-personas" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="rec-personas" className="m-0 text-base font-semibold">Quién los terminó</h3>
        <Boton icono="download" ocupado={ocupado} disabled={!lista.length} className="max-sm:w-full pointer-coarse:min-h-12" onClick={() => void exportar()}>Exportar</Boton>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:flex-col max-sm:items-stretch">
        <Buscador clase="min-w-0 grow-2 basis-full max-sm:basis-auto lg:basis-64" valor={q} onCambiar={(v) => poner({ q: v })} placeholder="Buscar una persona" etiqueta="Buscar una persona" />
        <Seleccion className="min-w-0 flex-1 basis-40 max-sm:basis-auto" valor={panel} aria-label="Panel" onCambiar={(v) => poner({ panel: v })} opciones={[{ valor: '', etiqueta: 'Todos los paneles' }, ...PUBLICOS_GLOBO.map((p) => ({ valor: p, etiqueta: NOMBRE_PUBLICO[p] })), { valor: 'general', etiqueta: 'General' }]} />
        <Seleccion className="min-w-0 flex-1 basis-40 max-sm:basis-auto" valor={falta} aria-label="Avance" onCambiar={(v) => poner({ falta: v })} opciones={FALTA} />
      </div>
      <Lista etiqueta="Avance de cada persona">
        {!lista.length ? <Vacio icono="users-round" titulo="Nadie con esos filtros" detalle="Prueba con otro nombre o quita los filtros." /> : (
          <Tabla etiqueta="Avance de cada persona" cols="minmax(10rem,1.6fr) minmax(10rem,1.4fr) minmax(8rem,1fr) minmax(7rem,.8fr) 6rem" cabeceras={['Persona', 'Avance', 'Obligatorios', 'Última vez']} paginacion={pie}>
            {filas.map(({ p, c }) => (
              <Fila key={p.id}>
                <CeldaPrincipal nombre={p.nombre} detalle={rolDe(p)} />
                <Celda etiqueta="Avance">
                  <span className="flex w-full min-w-24 flex-col gap-2">
                    <span className="tabular-nums">{c.hechos} de {c.tocan} · {c.pct} %</span>
                    <Progress aria-hidden="true" className="h-1" value={c.pct} />
                  </span>
                </Celda>
                <Celda etiqueta="Obligatorios">{!c.obligatorios ? <span className="text-muted-foreground">Ninguno</span> : c.faltan ? <Insignia tono="aviso">{c.faltan === 1 ? 'Le falta 1' : `Le faltan ${c.faltan}`}</Insignia> : <Insignia tono="ok">Al día</Insignia>}</Celda>
                <Celda etiqueta="Última vez">{cuando(p.ultima)}</Celda>
                <CeldaAcciones><Boton tamano="sm" aria-label={`Ver los recorridos de ${p.nombre}`} onClick={() => onVer(p.id)}>Ver</Boton></CeldaAcciones>
              </Fila>
            ))}
          </Tabla>
        )}
      </Lista>
      <p className="m-0 text-sm text-muted-foreground">{lista.length === 1 ? '1 persona' : `${lista.length} personas`}, {prom} % de avance en promedio. El avance se mide sobre los recorridos que cada quien puede abrir con sus permisos.</p>
    </section>
  );
}
