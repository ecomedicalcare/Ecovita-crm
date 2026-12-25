import { Alternar, CampoArea, CampoNumero, Fecha, Interruptor } from '@/kit';
import { NotaCampo, SeccionPanel } from '@/components/ecognia/Bloques';
import { Casilla, GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import type { Tono } from '@/components/ecognia/tonos';
import { MESES_C } from '../util';
import { rangoCert } from '@ecovita/shared';
import { SIGNO, diasVigencia, fechaFin, vigenciaMala, type ErroresCert, type FormCert } from './estado';
import { PAR } from './piezas';
import { imcOms } from './texto';

/** Campos por tipo (académico, laboral con incapacidad, viaje), signos vitales, antropometría + IMC, vigencia del QR y observaciones. */
type Poner = (c: Partial<FormCert>) => void;
interface Props { f: FormCert; poner: Poner; errores: ErroresCert }

export function PorTipo({ f, poner, errores, incap }: Props & { incap: (v: boolean) => void }) {
  if (f.tipo === 'academico') return (
    <SeccionPanel className="gap-4" titulo="Datos del certificado académico" icono="graduation-cap">
      <CampoArea etiqueta="Diagnóstico o motivo (opcional)" rows={2} claseEntrada="min-h-16" value={f.dx} onChange={(e) => poner({ dx: e.target.value })} placeholder="Motivo del certificado académico…" />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Fecha etiqueta="Fecha de inicio (opcional)" valor={f.fi} onCambiar={(fi) => poner({ fi })} />
        <Fecha etiqueta="Fecha final (opcional)" valor={f.ff} onCambiar={(ff) => poner({ ff })} />
      </div>
    </SeccionPanel>);
  if (f.tipo === 'laboral') return (
    <SeccionPanel className="gap-4" titulo="Datos laborales" icono="briefcase">
      <Casilla amplia className="pointer-coarse:min-h-12 pointer-coarse:items-center" etiqueta="Es un certificado de incapacidad / reposo médico" checked={f.incap} onCheckedChange={(v) => incap(v === true)} />
      {f.incap && <>
        <CampoArea etiqueta="Diagnóstico" rows={2} claseEntrada="min-h-16" value={f.dx} onChange={(e) => poner({ dx: e.target.value })} />
        <div className="grid items-start gap-4 sm:grid-cols-3">
          <Fecha etiqueta="Fecha de inicio" valor={f.fi} onCambiar={(fi) => poner({ fi, ff: fechaFin(fi, f.diasRep) || f.ff })} />
          <CampoNumero etiqueta="Días de reposo" unidad="días" min={1} max={365} error={errores.diasRep} valor={f.diasRep} onCambiar={(diasRep) => poner({ diasRep, ff: fechaFin(f.fi, diasRep) || f.ff })} />
          <Fecha etiqueta="Fecha final (automática)" deshabilitado placeholder="Sale sola" valor={f.ff} onCambiar={() => undefined} />
        </div></>}
    </SeccionPanel>);
  if (f.tipo === 'viaje') return (
    <SeccionPanel className="gap-4" titulo="Aptitud para viajar" icono="plane">
      <GrupoOpciones etiqueta="Aptitud para viajar" columnas={2}>
        <Opcion icono="circle-check" seleccionado={f.aptoViaje} onClick={() => poner({ aptoViaje: true })}>Apto para viajar</Opcion>
        <Opcion icono="circle-x" seleccionado={!f.aptoViaje} onClick={() => poner({ aptoViaje: false })}>No apto</Opcion>
      </GrupoOpciones>
    </SeccionPanel>);
  return null;
}

type Signo = keyof typeof SIGNO;
const EJ: Record<Signo, [string, string, string]> = { ta_s: ['TA sistólica', 'mmHg', '120'], ta_d: ['TA diastólica', 'mmHg', '80'], fc: ['Frec. cardíaca', 'l/m', '80'], resp: ['Respiración', 'r/m', '16'], peso: ['Peso', '', ''], talla: ['Talla', 'cm', '165'] };
const TONO_IMC = (c: string): Tono => (c === 'Normal' ? 'ok' : c.includes('Obesidad') || c.includes('severo') ? 'peligro' : 'aviso');

export function Signos({ f, poner, errores }: Props) {
  const kg = f.unidad === 'lbs' ? (parseFloat(f.peso) || 0) * 0.453592 : parseFloat(f.peso) || 0, m = (parseFloat(f.talla) || 0) / 100;
  const imc = kg > 0 && m > 0 ? kg / (m * m) : 0, cls = imc ? imcOms(imc, Number(f.pac?.edad) || 0) : '';
  const unidad = (u: 'kg' | 'lbs') => { if (u === f.unidad) return; const p = parseFloat(f.peso) || 0;
    poner({ unidad: u, peso: p > 0 ? (u === 'lbs' ? p * 2.20462 : p / 2.20462).toFixed(1) : f.peso }); };
  const num = (k: Signo, extra?: { unidad: string; placeholder: string }) => (
    <CampoNumero etiqueta={EJ[k][0]} unidad={EJ[k][1]} placeholder={EJ[k][2]} {...extra} decimales={k === 'peso' || k === 'talla'} min={rangoCert(SIGNO[k], f.unidad)[0]} max={rangoCert(SIGNO[k], f.unidad)[1]} error={errores[k]} valor={f[k]} onCambiar={(v) => poner({ [k]: v })} />);
  return (
    <div className={PAR}>
      <div><SeccionPanel className="gap-4" titulo="Signos vitales" icono="heart-pulse" extra={<Interruptor checked={f.svIncluir} onChange={(e) => poner({ svIncluir: e.target.checked })} aria-label="Incluir los signos vitales en el PDF" etiqueta="En el PDF" />}>
        {f.svIncluir && <div className="grid grid-cols-2 items-start gap-4">{num('ta_s')}{num('ta_d')}{num('fc')}{num('resp')}</div>}
      </SeccionPanel></div>
      <div><SeccionPanel className="gap-4" titulo="Peso, talla e IMC" icono="scale" extra={<Interruptor checked={f.antroIncluir} onChange={(e) => poner({ antroIncluir: e.target.checked })} aria-label="Incluir la antropometría en el PDF" etiqueta="En el PDF" />}>
        {f.antroIncluir && <>
          <div className="grid grid-cols-2 items-start gap-4">
            {num('peso', { unidad: f.unidad, placeholder: f.unidad === 'kg' ? '70.0' : '154.3' })}{num('talla')}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Alternar etiqueta="Unidad del peso" valor={f.unidad} onCambiar={(u) => unidad(u as 'kg' | 'lbs')} opciones={[{ valor: 'kg', etiqueta: 'kg' }, { valor: 'lbs', etiqueta: 'lbs' }]} />
            <NotaCampo tono={imc ? TONO_IMC(cls) : 'neutro'}>{imc ? <>IMC <b>{imc.toFixed(1)}</b> kg/m² · {cls}</> : 'El IMC y su clasificación OMS salen al escribir el peso y la talla.'}</NotaCampo>
          </div></>}
      </SeccionPanel></div>
    </div>
  );
}

export function Vigencia({ f, poner, errores }: Props) {
  const dias = diasVigencia(f), v = new Date(); v.setDate(v.getDate() + dias);
  return (
    <div className={PAR}>
      <div><SeccionPanel className="gap-4" titulo="Vigencia del QR" icono="timer">
        <GrupoOpciones etiqueta="Vigencia" className="flex flex-wrap">
          {['30', '60', '90', '180'].map((d) => <Opcion key={d} seleccionado={f.vig === d} onClick={() => poner({ vig: d })}>{d} días</Opcion>)}
          <Opcion seleccionado={f.vig === 'custom'} onClick={() => poner({ vig: 'custom' })}>Otra</Opcion>
        </GrupoOpciones>
        {f.vig === 'custom' && <CampoNumero className="max-w-48" etiqueta="Días de vigencia" obligatorio unidad="días" min={1} max={3650} error={errores.vigCustom} valor={f.vigCustom} onCambiar={(vigCustom) => poner({ vigCustom })} />}
        {!vigenciaMala(f) && <NotaCampo>Vence el <b>{String(v.getDate()).padStart(2, '0')} {MESES_C[v.getMonth()]} {v.getFullYear()}</b> ({dias} días).</NotaCampo>}
      </SeccionPanel></div>
      <div>
        <CampoArea etiqueta="Observaciones (opcional)" rows={3} value={f.obs} onChange={(e) => poner({ obs: e.target.value })} placeholder="Salen al final del texto del certificado…" />
      </div>
    </div>
  );
}
