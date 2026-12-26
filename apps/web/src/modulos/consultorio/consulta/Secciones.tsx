import type { ReactNode } from 'react';
import { CLAVES_SIGNOS, SIGNOS, SISTEMAS, TIPOS_CONSULTA, TIPOS_CONSULTA_ELEGIBLES, banderaSigno, categoriaImc, type ClaveSigno, type ConsultaConsultorio } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo, CampoArea, Fecha, Hora, Icono, Seleccion } from '@/kit';
import { CajaBusqueda } from '@/kit/Lista';
import { Dato } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import { cie10, citasPaciente, type Cie10 } from '../../historia/api';
import { Busca } from '../../historia/consulta/Busca';
import { imcDe, leerSignos, type FormConsulta, type Poner } from '../../historia/consulta/estado';
import { fechaLarga, hora, nombreDe } from '../../historia/util';
import { limites, signosMalos } from './signos';
import type { Errores } from './useEdicion';

/** Los campos de la consulta, los mismos de Historia clínica (D2: no se pierde ninguno), por secciones. El plan va en `Plan.tsx`. */
export interface P { f: FormConsulta; poner: Poner; err: Errores; d: ConsultaConsultorio }
export const DOS = 'grid gap-4 sm:grid-cols-2';
/** El médico y la cita llevan textos largos: ocupan las dos columnas para que no se corten. */
const ANCHO = 'sm:col-span-2';
export const ATAJO = 'h-auto min-h-8 py-1 max-w-full whitespace-normal pointer-coarse:min-h-12';

/** Fila de atajos de un toque, con su rótulo. */
export const Atajos = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div role="group" aria-label={titulo} className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted-foreground max-sm:w-full">{titulo}</span>{children}</div>
);

/** Buscador con su etiqueta visible: vacía el campo al elegir y, con Enter, agrega lo escrito a mano. */
export const Buscar = ({ etiqueta, children }: { etiqueta: string; children: ReactNode }) => (
  <div className="grid gap-1.5"><span className="text-xs font-bold tracking-wide" aria-hidden="true">{etiqueta}</span><CajaBusqueda clase="w-full">{children}</CajaBusqueda></div>
);

export function Motivo({ f, poner, err, d }: P) {
  const { op, expediente: e, detalle } = d;
  const { datos: citas = [] } = useConsulta(`/api/historia/citas_paciente?paciente_id=${e.paciente.id}`, () => citasPaciente(e.paciente.id));
  // Solo las citas libres (o la de esta consulta), y la suya siempre, aunque ya no esté cerca
  const libres = citas.filter((c) => (!c.consulta_id || c.consulta_id === detalle.consulta.id) && c.fecha.slice(0, 10) <= op.hoy).map((c) => ({ id: c.id, fecha: c.fecha, estudio: c.estudio }));
  const lista = detalle.cita && !libres.some((c) => c.id === detalle.cita!.id) ? [detalle.cita, ...libres] : libres;
  return (
    <div className="grid gap-4">
      <div className={DOS}>
        <Fecha etiqueta="Fecha" obligatorio max={op.hoy} valor={f.fecha.slice(0, 10)} onCambiar={(v) => v && poner('fecha', `${v}T${f.fecha.slice(11)}`)} />
        <Hora etiqueta="Hora" valor={f.fecha.slice(11)} onCambiar={(v) => poner('fecha', `${f.fecha.slice(0, 10)}T${v}`)} />
        <Seleccion id="con-medico" className={ANCHO} etiqueta="Médico que firma" obligatorio deshabilitada={!!op.medico && !op.perm.admin} error={err.medico ? 'Elige el médico que firma.' : null}
          valor={f.medico_id} onCambiar={(v) => poner('medico_id', v)} opciones={op.medicos.map((m) => ({ valor: String(m.id), etiqueta: [nombreDe(m), m.especialidad].filter(Boolean).join(' · ') }))} />
        <Seleccion className={ANCHO} etiqueta="Cita de la agenda" valor={f.cita_id} onCambiar={(v) => poner('cita_id', v)} opciones={[{ valor: '', etiqueta: 'Sin cita vinculada' }, ...lista.map((c) => ({ valor: String(c.id), etiqueta: `${fechaLarga(c.fecha)} · ${hora(c.fecha)} · ${c.estudio || 'Cita'}` }))]} />
        <Seleccion etiqueta="Tipo de consulta" valor={f.tipo} onCambiar={(v) => poner('tipo', v)} opciones={TIPOS_CONSULTA_ELEGIBLES.concat(f.tipo === 'seguimiento' ? ['seguimiento'] : []).map((valor) => ({ valor, etiqueta: TIPOS_CONSULTA[valor]![0] }))} />
        <Campo etiqueta="Tiempo de evolución" maxLength={60} list="hcTeList" placeholder="3 días, 2 semanas…" value={f.te} onChange={(e) => poner('te', e.target.value)} />
      </div>
      <CampoArea id="con-motivo" etiqueta="Motivo de consulta" obligatorio error={err.motivo ? 'Escribe el motivo de consulta para finalizar.' : null} rows={2} claseEntrada="min-h-16" placeholder="En palabras del paciente: ¿qué lo trae hoy?" value={f.motivo} onChange={(e) => poner('motivo', e.target.value)} />
      <CampoArea etiqueta="Enfermedad actual" rows={3} placeholder="Inicio, evolución, síntomas asociados, tratamientos previos…" value={f.ea} onChange={(e) => poner('ea', e.target.value)} />
      <CampoArea etiqueta="Revisión por sistemas" rows={2} claseEntrada="min-h-16" placeholder="Niega fiebre, disnea, pérdida de peso…" value={f.rs} onChange={(e) => poner('rs', e.target.value)} />
    </div>
  );
}

/** Cambia el peso entre kg y lb; se guarda en kg, como hoy. */
export function UnidadPeso({ f, poner }: P) {
  const cambiar = (u: string) => {
    const x = Number(f.sv.peso);
    if (u === f.pesoU) return;
    if (f.sv.peso.trim() && !Number.isNaN(x)) poner('sv', (a) => ({ ...a, peso: (u === 'lb' ? x / 0.45359237 : x * 0.45359237).toFixed(1) }));
    poner('pesoU', u as FormConsulta['pesoU']);
  };
  return <Alternar etiqueta="Unidad del peso" valor={f.pesoU} onCambiar={cambiar} opciones={[{ valor: 'kg', etiqueta: 'kg' }, { valor: 'lb', etiqueta: 'lb' }]} />;
}

const AVISO: Record<string, string> = { alto: 'Alto', bajo: 'Bajo' };
/** «antes 148», con la flecha de si hoy subió o bajó. En libras, el peso de antes también va en libras. */
function Antes({ k, hoy, antes, lb }: { k: ClaveSigno; hoy: number | null; antes: number | null | undefined; lb: boolean }) {
  if (antes == null) return null;
  const sube = hoy != null && hoy > antes, baja = hoy != null && hoy < antes;
  return <span className="inline-flex items-center gap-1">· antes {k === 'peso' && lb ? Math.round(antes / 0.045359237) / 10 : antes}
    {(sube || baja) && <><Icono n={sube ? 'trending-up' : 'trending-down'} className="size-3.5" /><span className="sr-only">{sube ? 'subió' : 'bajó'}</span></>}</span>;
}
export function SignosVitales({ f, poner, d }: P) {
  const s = leerSignos(f), v = imcDe(f), [cat] = categoriaImc(v), antes = d.detalle.anterior?.signos, malos = signosMalos(f);
  return (
    <div className="grid grid-cols-2 gap-4 max-xs:grid-cols-1 md:grid-cols-3">
      {CLAVES_SIGNOS.map((k) => {
        const fuera = AVISO[banderaSigno(k, s[k]) ?? ''], [, , min, max, , , dec] = SIGNOS[k];
        return (
          <Campo key={k} id={`con-${k}`} error={malos.includes(k) ? limites(k) : null} etiqueta={SIGNOS[k][0]} type="number" inputMode="decimal" step={dec ? '0.1' : '1'} min={min} max={k === 'peso' ? 900 : max} value={f.sv[k]}
            claseEntrada={fuera ? 'border-aviso tabular-nums' : 'tabular-nums'} onChange={(e) => poner('sv', (a) => ({ ...a, [k]: e.target.value }))}
            ayuda={<span className="text-xs">{k === 'peso' ? f.pesoU : SIGNOS[k][1]} <Antes k={k} hoy={s[k]} antes={antes?.[k]} lb={f.pesoU === 'lb'} />{fuera && <> · <b className="text-aviso-texto">{fuera}</b></>}</span>} />
        );
      })}
      <Dato etiqueta="IMC" valor={v ?? '—'} nota={cat} className="self-start" />
    </div>
  );
}

export function Examen({ f, poner }: P) {
  const n = Object.values(f.sis).filter((x) => x.trim()).length;
  const normal = () => poner('sis', (a) => Object.fromEntries(Object.entries(SISTEMAS).map(([k, x]) => [k, a[k]?.trim() ? a[k]! : x[2]])));
  return (
    <div className="grid gap-4">
      <CampoArea etiqueta="Hallazgos generales" rows={3} placeholder="Hallazgos generales de la exploración…" value={f.ex} onChange={(e) => poner('ex', e.target.value)} />
      <details className="group rounded-md border border-border">
        <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 p-4 text-sm font-semibold">
          <Icono n="list-tree" className="size-4" /> Examen por sistemas
          <span className="text-xs font-normal text-muted-foreground">{n ? `${n} de ${Object.keys(SISTEMAS).length} con datos` : 'Opcional'}</span>
          <Icono n="chevron-down" className="ml-auto size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-4 p-4 pt-0">
          <Boton tamano="sm" icono="check-check" className="justify-self-start" onClick={normal}>Marcar todo normal</Boton>
          <div className={DOS}>
            {Object.entries(SISTEMAS).map(([k, x]) => (
              <div key={k} className="grid content-start gap-2">
                <CampoArea etiqueta={x[0]} rows={2} claseEntrada="min-h-16" value={f.sis[k] ?? ''} onChange={(e) => poner('sis', (a) => ({ ...a, [k]: e.target.value }))} />
                {!f.sis[k]?.trim() && <Boton tamano="sm" className={`justify-self-start ${ATAJO}`} aria-label={`${x[0]}: normal`} onClick={() => poner('sis', (a) => ({ ...a, [k]: x[2] }))}>Normal</Boton>}
              </div>
            ))}
          </div>
        </div>
      </details>
    </div>
  );
}

const pintarDx = (x: Cie10) => (<><span className="ck-code">{x.codigo || '—'}</span><div className="ck-ac__t"><b>{x.nombre}</b><small>{x.veces ? `Usado ${x.veces} ${x.veces === 1 ? 'vez' : 'veces'} en el centro` : 'CIE-10'}</small></div></>);
const sinDx = () => 'Sin coincidencias. Escríbelo a mano en «Diagnóstico principal».';

/** fcu-4: en un control, cómo va el paciente (sale en su nota de evolución). */
const EVOLUCION = [{ valor: 'mejora', etiqueta: 'Mejora' }, { valor: 'estable', etiqueta: 'Estable' }, { valor: 'empeora', etiqueta: 'Empeora' }];
export function Diagnostico({ f, poner, err, d }: P) {
  const previos = d.expediente.problemas.slice(0, 4);
  return (
    <div className="grid gap-4">
      {f.tipo === 'control' && <Alternar className="justify-self-start" etiqueta="Evolución desde la consulta anterior" valor={f.evol} onCambiar={(v) => poner('evol', v)} opciones={EVOLUCION} />}
      <Alternar className="justify-self-start" etiqueta="Tipo de diagnóstico" valor={f.tipoDx} onCambiar={(v) => poner('tipoDx', v as FormConsulta['tipoDx'])} opciones={[{ valor: 'presuntivo', etiqueta: 'Presuntivo' }, { valor: 'definitivo', etiqueta: 'Definitivo' }]} />
      <Buscar etiqueta="Buscar en el CIE-10">
        <Busca<Cie10> etiqueta="Buscar en el CIE-10" placeholder="Hipertensión, I10…" buscar={cie10} pintar={pintarDx} vacio={sinDx} elegir={(x) => { poner('cie', x.codigo || ''); poner('dx', x.nombre); }} />
      </Buscar>
      <div className="grid gap-4 sm:grid-cols-4">
        <Campo etiqueta="Código" maxLength={10} placeholder="I10" value={f.cie} onChange={(e) => poner('cie', e.target.value)} />
        <Campo id="con-dx" etiqueta="Diagnóstico principal" obligatorio={d.op.opc.requiere_dx} error={err.dx ? 'El diagnóstico es obligatorio para finalizar.' : null} maxLength={200} className="sm:col-span-3" placeholder="Hipertensión esencial (primaria)" value={f.dx} onChange={(e) => poner('dx', e.target.value)} />
      </div>
      {previos.length > 0 && <Atajos titulo="Diagnósticos previos">
        {previos.map((x) => <Boton key={`${x.cie10}${x.nombre}`} tamano="sm" className={ATAJO} onClick={() => { poner('cie', x.cie10 ?? ''); poner('dx', x.nombre); }}>{[x.cie10, x.nombre].filter(Boolean).join(' · ')}</Boton>)}
      </Atajos>}
      <Buscar etiqueta="Otros diagnósticos">
        <Busca<Cie10> etiqueta="Otros diagnósticos" placeholder="Búscalo o escríbelo y pulsa Enter…" buscar={cie10} pintar={pintarDx} vacio={(q) => <>Pulsa <b>Enter</b> para agregar «{q}».</>}
          elegir={(x) => poner('otros', (a) => [...a, { cie10: x.codigo || '', nombre: x.nombre }])} alEnter={(nombre) => poner('otros', (a) => [...a, { cie10: '', nombre }])} />
      </Buscar>
      {f.otros.map((x, i) => (
        <div key={`${i}-${x.nombre}`} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 break-words">{[x.cie10, x.nombre].filter(Boolean).join(' · ')}</span>
          <BotonIcono icono="x" etiqueta={`Quitar ${x.nombre}`} onClick={() => poner('otros', (a) => a.filter((_, j) => j !== i))} /></div>
      ))}
    </div>
  );
}
