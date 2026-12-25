import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { CLAVES_SIGNOS, SIGNOS, SISTEMAS, TIPOS_CONSULTA, VIAS, banderaSigno, categoriaImc, type MedConsulta } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo, CampoArea, Fecha, Hora, Icono, Interruptor, Seleccion, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Dato } from '@/components/ecognia/Bloques';
import { imcDe, leerSignos, type FormConsulta, type Poner } from '../../historia/consulta/estado';
import { ANTES, CONTROLES, DX_PREVIOS, PACIENTE } from '../muestra';

/** Los campos de la consulta, los mismos de Historia clínica (D2: no se pierde ninguno), en secciones que usan las dos versiones. */
export interface P { f: FormConsulta; poner: Poner }
const DOS = 'grid gap-4 sm:grid-cols-2';
/** En tablet la columna es angosta: el campo ocupa las dos para que su texto no se corte. */
const ANCHO = 'md:max-xl:col-span-2';
const ATAJO = 'h-auto min-h-8 max-w-full whitespace-normal pointer-coarse:min-h-12';

/** Fila de atajos de un toque, con su rótulo. */
const Atajos = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div role="group" aria-label={titulo} className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted-foreground max-sm:w-full">{titulo}</span>{children}</div>
);

/** Campo que agrega a una lista con Enter. */
function Agregar({ etiqueta, placeholder, alAgregar }: { etiqueta: string; placeholder: string; alAgregar: (t: string) => void }) {
  const [t, setT] = useState('');
  const tecla = (e: KeyboardEvent) => { if (e.key === 'Enter' && t.trim()) { e.preventDefault(); alAgregar(t.trim()); setT(''); } };
  return <Campo etiqueta={etiqueta} placeholder={placeholder} ayuda={<span className="text-xs">Pulsa Enter para agregarlo.</span>} value={t} onChange={(e) => setT(e.target.value)} onKeyDown={tecla} />;
}

export function Motivo({ f, poner }: P) {
  return (
    <div className="grid gap-4">
      <div className={DOS}>
        <Fecha etiqueta="Fecha" valor={f.fecha.slice(0, 10)} onCambiar={(v) => poner('fecha', `${v}T${f.fecha.slice(11)}`)} />
        <Hora etiqueta="Hora" valor={f.fecha.slice(11)} onCambiar={(v) => poner('fecha', `${f.fecha.slice(0, 10)}T${v}`)} />
        <Seleccion className={ANCHO} etiqueta="Médico que firma" valor={f.medico_id} onCambiar={(v) => poner('medico_id', v)} opciones={[{ valor: '1', etiqueta: 'Dra. Prueba · Medicina interna' }]} />
        <Seleccion className={ANCHO} etiqueta="Cita de la agenda" valor={f.cita_id} onCambiar={(v) => poner('cita_id', v)} opciones={[{ valor: '', etiqueta: 'Sin cita vinculada' }, { valor: '1', etiqueta: 'Hoy · 9:00 a. m. · Consulta' }]} />
        <Seleccion etiqueta="Tipo de consulta" valor={f.tipo} onCambiar={(v) => poner('tipo', v)} opciones={Object.entries(TIPOS_CONSULTA).map(([valor, [etiqueta]]) => ({ valor, etiqueta }))} />
        <Campo etiqueta="Tiempo de evolución" placeholder="3 días, 2 semanas…" value={f.te} onChange={(e) => poner('te', e.target.value)} />
      </div>
      <CampoArea etiqueta="Motivo de consulta" obligatorio rows={2} claseEntrada="min-h-16" placeholder="En palabras del paciente: ¿qué lo trae hoy?" value={f.motivo} onChange={(e) => poner('motivo', e.target.value)} />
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
export function SignosVitales({ f, poner }: P) {
  const s = leerSignos(f), v = imcDe(f), [cat] = categoriaImc(v);
  return (
    <div className="grid grid-cols-2 gap-4 max-xs:grid-cols-1 md:grid-cols-3">
      {CLAVES_SIGNOS.map((k) => {
        const fuera = AVISO[banderaSigno(k, s[k]) ?? ''], antes = k === 'peso' && f.pesoU === 'lb' ? Math.round(ANTES.peso! / 0.045359237) / 10 : ANTES[k];
        return (
          <Campo key={k} etiqueta={SIGNOS[k][0]} type="number" inputMode="decimal" value={f.sv[k]}
            claseEntrada={fuera ? 'border-aviso tabular-nums' : 'tabular-nums'} onChange={(e) => poner('sv', (a) => ({ ...a, [k]: e.target.value }))}
            ayuda={<span className="text-xs">{k === 'peso' ? f.pesoU : SIGNOS[k][1]}{antes ? ` · antes ${antes}` : ''}{fuera && <> · <b className="text-aviso-texto">{fuera}</b></>}</span>} />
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
        <div className="grid gap-4 p-4">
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

export function Diagnostico({ f, poner }: P) {
  return (
    <div className="grid gap-4">
      <Alternar className="justify-self-start" etiqueta="Tipo de diagnóstico" valor={f.tipoDx} onCambiar={(v) => poner('tipoDx', v as FormConsulta['tipoDx'])} opciones={[{ valor: 'presuntivo', etiqueta: 'Presuntivo' }, { valor: 'definitivo', etiqueta: 'Definitivo' }]} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Campo etiqueta="CIE-10" placeholder="I10" value={f.cie} onChange={(e) => poner('cie', e.target.value)} />
        <Campo etiqueta="Diagnóstico principal" obligatorio className="sm:col-span-3" placeholder="Busca por nombre o código…" value={f.dx} onChange={(e) => poner('dx', e.target.value)} />
      </div>
      <Atajos titulo="Diagnósticos previos">
        {DX_PREVIOS.map((x) => <Boton key={x.cie} tamano="sm" className={ATAJO} onClick={() => { poner('cie', x.cie); poner('dx', x.dx); }}>{x.cie} · {x.dx}</Boton>)}
      </Atajos>
      <Agregar etiqueta="Otros diagnósticos" placeholder="Nombre o código CIE-10…" alAgregar={(nombre) => poner('otros', (a) => [...a, { cie10: '', nombre }])} />
      {f.otros.map((x, i) => (
        <div key={`${i}-${x.nombre}`} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 break-words">{x.nombre}</span>
          <BotonIcono icono="x" etiqueta={`Quitar ${x.nombre}`} onClick={() => poner('otros', (a) => a.filter((_, j) => j !== i))} /></div>
      ))}
    </div>
  );
}

/** Aviso de alergia de la maqueta: busca el nombre del agente. En con-3 se usa la regla real de Historia (alergiaDe y confirmar). */
const alergico = (t: string) => PACIENTE.alergias.find((a) => t.toLowerCase().includes(a.agente.toLowerCase()))?.agente;

export function Medicamentos({ f, poner }: P) {
  const sumar = (m: MedConsulta) => {
    if (alergico(m.medicamento)) toast('warn', `${PACIENTE.nombre} es alérgica a ${alergico(m.medicamento)}.`);
    poner('meds', (a) => [...a, { dosis: '', via: 'oral', frecuencia: '', duracion: '', indicaciones: '', ...m }]);
  };
  const cambiar = (i: number, k: keyof MedConsulta, v: string) => poner('meds', (a) => a.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="grid gap-4">
      <Agregar etiqueta="Medicamentos indicados" placeholder="Busca o escribe un medicamento…" alAgregar={(t) => sumar({ medicamento: t })} />
      {f.meds.map((m, i) => (
        <div key={`${i}-${m.medicamento}`} className="grid gap-4 rounded-md border border-border p-4">
          <div className="flex items-center gap-2"><Icono n="pill" className="size-4 text-muted-foreground" /><span className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm"><b>{m.medicamento}</b>{alergico(m.medicamento) && <Insignia tono="peligro" icono="shield-alert">Alergia: {alergico(m.medicamento)}</Insignia>}</span>
            <BotonIcono icono="x" etiqueta={`Quitar ${m.medicamento}`} onClick={() => poner('meds', (a) => a.filter((_, j) => j !== i))} /></div>
          <div className={DOS}>
            <Campo etiqueta="Dosis" value={m.dosis ?? ''} onChange={(e) => cambiar(i, 'dosis', e.target.value)} />
            <Seleccion etiqueta="Vía" valor={m.via ?? 'oral'} onCambiar={(v) => cambiar(i, 'via', v)} opciones={Object.entries(VIAS).map(([valor, etiqueta]) => ({ valor, etiqueta }))} />
            <Campo etiqueta="Frecuencia" value={m.frecuencia ?? ''} onChange={(e) => cambiar(i, 'frecuencia', e.target.value)} />
            <Campo etiqueta="Duración" value={m.duracion ?? ''} onChange={(e) => cambiar(i, 'duracion', e.target.value)} />
            <Campo etiqueta="Indicaciones" className="sm:col-span-2" placeholder="Opcional" value={m.indicaciones ?? ''} onChange={(e) => cambiar(i, 'indicaciones', e.target.value)} />
          </div>
        </div>
      ))}
      <Atajos titulo="Repetir de su medicación activa">
        {PACIENTE.medicacion.filter((m) => !f.meds.some((x) => x.medicamento === m.nombre)).map((m) => (
          <Boton key={m.nombre} tamano="sm" icono="plus" className={ATAJO} onClick={() => sumar({ medicamento: m.nombre, dosis: m.dosis, frecuencia: m.uso })}>{m.nombre}</Boton>
        ))}
      </Atajos>
    </div>
  );
}

export function Plan({ f, poner }: P) {
  return (
    <div className="grid gap-6">
      <CampoArea etiqueta="Plan de tratamiento" rows={3} value={f.plan} onChange={(e) => poner('plan', e.target.value)} />
      <Medicamentos f={f} poner={poner} />
      <CampoArea etiqueta="Indicaciones al paciente" rows={2} claseEntrada="min-h-16" value={f.ind} onChange={(e) => poner('ind', e.target.value)} />
      <div className="grid gap-2">
      <div className={DOS}>
        <Fecha etiqueta="Próximo control" valor={f.prox} onCambiar={(v) => poner('prox', v)} />
        <div className="self-end sm:pb-2"><Interruptor etiqueta="Apartar la cita al finalizar" checked={f.agendar} onChange={(e) => poner('agendar', e.target.checked)} /></div>
      </div>
      <Atajos titulo="Control en">
        {CONTROLES.map(([v, t]) => <Boton key={v} tamano="sm" className={ATAJO} presionado={f.prox === v} onClick={() => poner('prox', v)}>{t}</Boton>)}
      </Atajos>
      </div>
      <CampoArea etiqueta="Notas privadas" ayuda="Solo las ven tú y el superadministrador. No salen en el PDF." rows={2} claseEntrada="min-h-16" value={f.priv} onChange={(e) => poner('priv', e.target.value)} />
    </div>
  );
}

/** §4.4 C: cada botón abrirá el modal de su módulo, ya ligado a la consulta y con el diagnóstico copiado (con-4). */
const DOCS = [
  { t: 'Recetas', b: [['Receta', 'pill']] },
  { t: 'Análisis y estudios', b: [['Indicación', 'flask-conical']] },
  { t: 'Certificados y referimientos', b: [['Certificado médico', 'file-badge'], ['Licencia médica', 'file-clock'], ['Constancia de asistencia', 'file-check'], ['Referimiento', 'send']] },
] as const;
export function Documentos() {
  return (
    <div className="grid gap-6">
      {DOCS.map((d) => (
        <div key={d.t} className="grid gap-2">
          <b className="text-sm font-semibold">{d.t}</b>
          <div className="flex flex-wrap gap-2 pointer-coarse:*:min-h-12">{d.b.map(([t, ico]) => <Boton key={t} icono={ico}>{t}</Boton>)}</div>
        </div>
      ))}
    </div>
  );
}
