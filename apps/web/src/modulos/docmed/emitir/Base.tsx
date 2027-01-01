import type { OpcionesDocs } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo, CampoBuscar, Fecha, Icono, Rotulo, Seleccion } from '@/kit';
import { cn } from '@/lib/utils';
import { INICIALES } from '../../empresas/clases';
import { buscarPacientes } from '../api';
import type { Signos } from './estado';

/** Paciente, médico que firma, fecha, diagnóstico y signos vitales opcionales (la base de todo documento). */
export interface Pac { id: number; nombre: string; cedula: string; edad: number | null }
interface Props {
  op: OpcionesDocs; pac: Pac | null; setPac: (p: Pac | null) => void; med: number | null; setMed: (m: number | null) => void;
  fecha: string; setFecha: (f: string) => void; dx: string; setDx: (d: string) => void; sv: Signos; setSv: (s: Signos) => void; verSv: boolean; setVerSv: (v: boolean) => void;
  /** Desde una consulta: el paciente y el médico que firma son los de ella. */
  fijos?: boolean;
  /** Ya se intentó emitir: se marca lo obligatorio que siga vacío. */
  intento?: boolean;
}
const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');
const datos = (...x: (string | false)[]) => x.filter(Boolean).join(' · ');
const SV: [keyof Signos, string, string][] = [['talla', 'Talla (cm)', '165'], ['ta', 'T.A. (mmHg)', '120/80'], ['fc', 'F.C. (lpm)', '80'], ['fr', 'F.R. (rpm)', '16'], ['temp', 'Temp. (°C)', '36.5'], ['spo2', 'SpO₂ (%)', '98']];

export function Base({ op, pac, setPac, med, setMed, fecha, setFecha, dx, setDx, sv, setSv, verSv, setVerSv, fijos, intento }: Props) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {pac ? (
          // Fuera de un <label>: tocar el nombre no puede quitar al paciente (SIS-1)
          <div className="grid min-w-0 grid-cols-1 gap-2">
            <Rotulo>Paciente</Rotulo>
            <div className="flex min-h-10 min-w-0 items-center gap-2 rounded-md border border-primary bg-muted p-2">
              <span className={INICIALES} aria-hidden="true">{ini(pac.nombre)}</span>
              <span className="grid min-w-0 flex-1"><b className="text-sm font-semibold break-words">{pac.nombre}</b>
                {(pac.cedula || pac.edad != null) && <span className="text-xs text-muted-foreground">{datos(pac.cedula, pac.edad != null && `${pac.edad} años`)}</span>}</span>
              {!fijos && <BotonIcono icono="x" etiqueta="Cambiar paciente" onClick={() => setPac(null)} />}
            </div>
          </div>
        ) : (
          <CampoBuscar etiqueta="Paciente" obligatorio autoFocus placeholder="Nombre, apellido o cédula…" error={intento ? 'Elige el paciente.' : null} buscar={buscarPacientes}
            pintar={(p) => <span className="flex min-w-0 items-center gap-2"><span className={INICIALES} aria-hidden="true">{ini(`${p.nombre} ${p.apellido}`)}</span>
              <span className="grid min-w-0"><b className="break-words">{p.nombre} {p.apellido}</b><small>{datos(p.cedula ?? '', p.edad != null && `${p.edad} años`, !!p.n_docs && `${p.n_docs} doc.`)}</small></span></span>}
            vacio={(q) => `Sin pacientes para «${q}»`} elegir={(p) => setPac({ id: p.id, nombre: `${p.nombre} ${p.apellido}`.trim(), cedula: p.cedula, edad: p.edad })} />
        )}
        <Seleccion etiqueta="Médico que firma" obligatorio deshabilitada={fijos} placeholder="Elige el médico" valor={med ? String(med) : undefined} onCambiar={(v) => setMed(Number(v) || null)}
          error={intento && !med ? 'Elige el médico que firma.' : null} 
          ayuda={op.firmables && !op.firmables.length ? 'Ningún médico te ha autorizado todavía. Se hace en su ficha, en Médicos.' : undefined}
          opciones={op.medicos.filter((m) => !op.firmables || op.firmables.includes(m.id) || m.id === med).map((m) => ({ valor: String(m.id), etiqueta: datos(m.nombre, m.especialidad ?? '') }))} />
        <Fecha etiqueta="Fecha de emisión" obligatorio valor={fecha} onCambiar={setFecha} error={intento && !fecha ? 'Indica la fecha de emisión.' : null} />
        <Campo etiqueta={op.opc.pideDx ? 'Diagnóstico' : 'Diagnóstico (opcional)'} ayuda="Sale en el PDF." maxLength={255} value={dx} onChange={(e) => setDx(e.target.value)} placeholder="Ej.: Faringoamigdalitis aguda" />
      </div>
      <div className="grid gap-4">
        <Boton variante="ghost" tamano="sm" icono="heart-pulse" className="justify-self-start pointer-coarse:min-h-12" aria-expanded={verSv} onClick={() => setVerSv(!verSv)}>
          Signos vitales (opcional) <Icono n="chevron-down" className={cn('animable:transition-transform', verSv && 'rotate-180')} /></Boton>
        {verSv && (
          <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-4">
            <div className="col-span-2 flex min-w-0 items-end gap-2">
              <Campo className="flex-1" etiqueta="Peso" inputMode="decimal" maxLength={12} value={sv.peso} onChange={(e) => setSv({ ...sv, peso: e.target.value })} />
              <Alternar etiqueta="Unidad del peso" valor={sv.peso_u} onCambiar={(v) => setSv({ ...sv, peso_u: v as 'lb' | 'kg' })} opciones={[{ valor: 'lb', etiqueta: 'lb' }, { valor: 'kg', etiqueta: 'kg' }]} />
            </div>
            {/* Texto libre: la tensión se escribe «120/80» */}
            {SV.map(([k, l, ph]) => <Campo key={k} etiqueta={l} inputMode={k === 'ta' ? undefined : 'decimal'} maxLength={12} placeholder={ph} value={sv[k]} onChange={(e) => setSv({ ...sv, [k]: e.target.value })} />)}
          </div>
        )}
      </div>
    </div>
  );
}
