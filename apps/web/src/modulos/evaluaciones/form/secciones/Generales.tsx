import { VACUNAS_EVAL, type FormEval } from '@ecovita/shared';
import { Alternar, BotonEnlace, CampoNumero, Estados, Fecha, Interruptor, Rotulo, fecha, type OpcionEstado } from '@/kit';
import { cedula } from '../../util';
import { AYUDA, ENTERA, REJA4, RENGLON, RENGLONES, RENGLON_FILA, RENGLON_T } from '../clases';
import { Seccion, Texto } from '../Seccion';
import type { Fe } from '../useFormEval';

const HOY = () => new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD, hora local

/** Secciones 1 (datos del paciente, de su ficha), 4 (gineco-obstétricos) y 9 (vacunación en tres estados). */
export function Datos({ f, d }: { f: Fe; d: FormEval }) {
  const p = d.paciente, sexo = p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : 'Otro';
  const kv: [string, string][] = [['Nombre completo', `${p.nombre} ${p.apellido}`.trim()], ['Cédula o pasaporte', cedula(p.cedula) || p.pasaporte || '—'],
    ['Fecha de nacimiento', p.fecha_nacimiento ? fecha(p.fecha_nacimiento) : '—'], ['Edad', p.edad != null ? `${p.edad} años` : '—'], ['Sexo', sexo],
    ['Teléfono', p.telefono || '—'], ['Correo', p.email || '—'], ['Dirección', p.direccion || '—']];
  return (
    <Seccion id="datos" f={f} extra={<BotonEnlace variante="ghost" tamano="sm" icono="external-link" href={`/pacientes/${p.id}`}>Ficha del paciente</BotonEnlace>}>
      <dl className={`${REJA4} m-0`}>{kv.map(([k, v]) => <div key={k} className="grid min-w-0 content-start gap-1"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="m-0 text-sm font-medium wrap-anywhere">{v}</dd></div>)}</dl>
    </Seccion>
  );
}

export function Gineco({ f }: { f: Fe }) {
  const aplica = f.si('gineco_aplica');
  const num = (c: string, label: string, min = 0, max = 30) => (
    <CampoNumero id={`ev_${c}`} etiqueta={label} min={min} max={max} valor={f.txt(c)} readOnly={f.ro} onCambiar={(v) => f.poner({ [c]: v })} />);
  const dia = (c: string, label: string) => <Fecha etiqueta={label} valor={f.txt(c)} max={HOY()} deshabilitado={f.ro} placeholder={f.ro ? 'Sin registrar' : undefined} onCambiar={(v) => f.poner({ [c]: v })} />;
  return (
    <Seccion id="gineco" f={f}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2"><span className="text-sm font-medium">¿Aplica a la paciente?</span>
        <Alternar etiqueta="¿Aplica a la paciente?" valor={aplica ? '1' : '0'} deshabilitado={f.ro} onCambiar={(v) => f.poner({ gineco_aplica: v === '1' })}
          opciones={[{ valor: '1', etiqueta: 'Aplica', icono: 'check' }, { valor: '0', etiqueta: 'No aplica', icono: 'minus' }]} />
      </div>
      {aplica && <div className={REJA4}>
        {num('gineco_menarquia_edad', 'Edad de menarquia', 6, 25)}
        {dia('gineco_fum', 'Última menstruación (FUM)')}
        {num('gineco_gestas', 'Gestas (G)')}{num('gineco_partos', 'Partos (P)')}{num('gineco_abortos', 'Abortos (A)')}
        <div className="grid content-start gap-2"><Rotulo>Citología / Papanicolaou</Rotulo>
          <div className="flex min-h-9 items-center"><Interruptor etiqueta="Vigente" checked={f.si('gineco_citologia_vigente')} disabled={f.ro} onChange={(e) => f.poner({ gineco_citologia_vigente: e.target.checked })} /></div></div>
        {f.si('gineco_citologia_vigente') && dia('gineco_citologia_fecha', 'Fecha de la última citología')}
        <div className={ENTERA}><Texto f={f} c="gineco_metodo_planificacion" label="Método de planificación familiar" ph="Ej.: anticonceptivos orales, DIU, ninguno…" /></div>
        <div className={ENTERA}><Texto f={f} c="gineco_observaciones" label="Observaciones gineco-obstétricas" ph="Otras observaciones relevantes…" max={500} area /></div>
      </div>}
    </Seccion>
  );
}

const EST_VAC: readonly OpcionEstado<'aplicada' | 'pendiente' | 'negado'>[] = [{ valor: 'aplicada', etiqueta: 'Aplicada', icono: 'check', tono: 'ok' },
  { valor: 'pendiente', etiqueta: 'Pendiente', icono: 'hourglass', tono: 'aviso' }, { valor: 'negado', etiqueta: 'Negado', icono: 'x', tono: 'neutro' }];
export function Vacunas({ f }: { f: Fe }) {
  return (
    <Seccion id="vacunas" f={f}>
      {!f.ro && <p className={AYUDA}>Un segundo toque deja la vacuna «sin dato».</p>}
      <div className={RENGLONES}>
        {VACUNAS_EVAL.map(([c, label]) => { const e = f.vac(c) as 'aplicada' | 'pendiente' | 'negado' | ''; return (
          <div key={c} className={RENGLON}><div className={RENGLON_FILA}><span className={RENGLON_T}>{label}</span>
            <Estados className="max-sm:[&_svg]:hidden" etiqueta={label} opciones={EST_VAC} valor={e} deshabilitado={f.ro} onCambiar={(v) => f.ponerVac(c, v || e)} /></div></div>); })}
      </div>
      <Texto f={f} c="vac_otras" label="Otras vacunas" ph="Ej.: influenza, VPH, varicela…" />
    </Seccion>
  );
}
