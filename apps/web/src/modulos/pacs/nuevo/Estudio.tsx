import { LADOS_PACS, LADO_PACS, MODALIDADES_PACS, MODALIDAD_PACS, TIPOS_RESPALDO_PACS, esLadoPacs, type OpcionesPacs } from '@ecovita/shared';
import { Icono, Tarjeta } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { cn } from '@/lib/utils';
import { nombreMed, sigla } from '../comun/piezas';
import { PUNTO_MOD, SECCION, SECCION_T } from '../comun/clases';
import { Numero } from '../informe/Numero';
import { OTRO, type FormNuevo, type Poner } from './estado';

/** Ficha de una modalidad: la elegida toma el acento; el color de la modalidad va solo como punto. */
const FICHA = 'grid cursor-pointer justify-items-center gap-1 rounded-lg border border-border bg-muted p-2 text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:border-primary aria-checked:bg-primary/10 aria-checked:text-foreground pointer-coarse:min-h-12 [&>svg]:size-5';
/** Valor de «No aplica» en la lista de lado (la lista del kit no admite el valor vacío). */
const SIN_LADO = 'no';

/** 2 · Estudio: modalidad en fichas, tipo desde el catálogo de Ítems (u «Otro (escribir)»), región, solicitante, radiólogo, equipo e indicación. */
export function PasoEstudio({ f, poner, op }: { f: FormNuevo; poner: Poner; op: OpcionesPacs }) {
  const tipos = op.tipos[f.modalidad]?.length ? op.tipos[f.modalidad]! : TIPOS_RESPALDO_PACS[f.modalidad];
  return (
    <Tarjeta libre clase={SECCION}>
      <h2 className={SECCION_T}><Numero n={2} /> Estudio</h2>
      <div className="grid gap-2">
        <span className="text-xs font-bold tracking-wide">Modalidad <span className="text-destructive-texto">*</span></span>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Modalidad">
          {MODALIDADES_PACS.map((m) => { const x = MODALIDAD_PACS[m], on = f.modalidad === m; return (
            <button key={m} type="button" role="radio" aria-checked={on} className={FICHA}
              onClick={() => poner({ modalidad: m, tipo: tipos.includes(f.tipo) || f.tipo === OTRO ? '' : f.tipo })}>
              <Icono n={x.ico} /><b className="inline-flex items-center gap-2 text-sm text-foreground"><i className={cn('size-2 rounded-full', PUNTO_MOD[m])} aria-hidden="true" />{sigla(m)}</b>
              <small className="text-center text-2xs">{x.l}</small></button>); })}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2 sm:col-span-2" id="pxTipo">
          <Seleccion etiqueta="Tipo de estudio" obligatorio placeholder="Selecciona el tipo" valor={f.tipo} onCambiar={(v) => poner({ tipo: v })}
            opciones={[...tipos.map((t) => ({ valor: t, etiqueta: t })), { valor: OTRO, etiqueta: 'Otro (escribir)' }]} />
          {f.tipo === OTRO && <Campo aria-label="Tipo de estudio (escrito)" autoFocus maxLength={140} placeholder="Escribe el tipo de estudio…" value={f.manual} onChange={(e) => poner({ manual: e.target.value })} />}
        </div>
        <Campo etiqueta="Región anatómica" maxLength={140} placeholder="Ej.: abdomen superior" value={f.region} onChange={(e) => poner({ region: e.target.value })} />
        <Seleccion etiqueta="Lado" valor={f.lado ?? SIN_LADO} onCambiar={(v) => poner({ lado: esLadoPacs(v) ? v : null })}
          opciones={[{ valor: SIN_LADO, etiqueta: 'No aplica' }, ...LADOS_PACS.map((l) => ({ valor: l, etiqueta: LADO_PACS[l].l }))]} />
        <Campo etiqueta="Médico solicitante" maxLength={150} placeholder="Médico que refiere (externo)" value={f.solicitante} onChange={(e) => poner({ solicitante: e.target.value })} />
        <Seleccion etiqueta="Radiólogo / médico que interpreta" valor={String(f.interpreta || 0)} onCambiar={(v) => poner({ interpreta: Number(v) || 0 })}
          opciones={[{ valor: '0', etiqueta: 'Sin asignar' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${nombreMed(`${m.nombre} ${m.apellido}`, m.sexo)}${m.especialidad ? ` · ${m.especialidad}` : ''}` }))]} />
        <Campo etiqueta="Equipo utilizado" className="sm:col-span-2" maxLength={120} placeholder="Marca / modelo" value={f.equipo} onChange={(e) => poner({ equipo: e.target.value })} />
        <CampoArea etiqueta="Indicación clínica" className="sm:col-span-2" rows={3} placeholder="Motivo de la solicitud, diagnóstico presuntivo…" value={f.indicacion} onChange={(e) => poner({ indicacion: e.target.value })} />
      </div>
    </Tarjeta>
  );
}
