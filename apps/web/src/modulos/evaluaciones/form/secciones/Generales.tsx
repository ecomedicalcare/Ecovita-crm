import { Link } from 'react-router-dom';
import { VACUNAS_EVAL, type FormEval } from '@ecovita/shared';
import { Alternar, Icono, fecha } from '@/kit';
import { Seccion, Texto } from '../Seccion';
import type { Fe } from '../useFormEval';

/** Secciones 1 (datos del paciente, de su ficha), 4 (gineco-obstétricos) y 9 (vacunación en tres estados). */
export function Datos({ f, d }: { f: Fe; d: FormEval }) {
  const p = d.paciente, sexo = p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : 'Otro';
  const kv: [string, string][] = [['Nombre completo', `${p.nombre} ${p.apellido}`.trim()], ['Documento de identidad / Pasaporte', p.cedula || p.pasaporte || '—'],
    ['Fecha de nacimiento', p.fecha_nacimiento ? fecha(p.fecha_nacimiento) : '—'], ['Edad', p.edad != null ? `${p.edad} años` : '—'], ['Sexo', sexo],
    ['Teléfono', p.telefono || '—'], ['Correo', p.email || '—'], ['Dirección', p.direccion || '—']];
  return (
    <Seccion id="datos" f={f} extra={<Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/pacientes/${p.id}`}><Icono n="external-link" /> Ficha del paciente</Link>}>
      <div className="ck-kvgrid ev-kv">{kv.map(([k, v]) => <div key={k} className="ck-kv"><span>{k}</span><b>{v}</b></div>)}</div>
    </Seccion>
  );
}

export function Gineco({ f }: { f: Fe }) {
  const aplica = f.si('gineco_aplica');
  const num = (c: string, label: string, min = 0, max = 30) => (
    <div className="ck-field"><label className="ck-label" htmlFor={`ev_${c}`}>{label}</label>
      <input id={`ev_${c}`} className="ck-input" type="number" min={min} max={max} value={f.txt(c)} readOnly={f.ro} onChange={(e) => f.poner({ [c]: e.target.value })} /></div>);
  return (
    <Seccion id="gineco" f={f}>
      <div className="ev-aplica"><span>¿Aplica a la paciente?</span>
        <Alternar etiqueta="Aplica" valor={aplica ? '1' : '0'} onCambiar={(v) => !f.ro && f.poner({ gineco_aplica: v === '1' })}
          opciones={[{ valor: '1', etiqueta: 'Sí aplica', icono: 'check' }, { valor: '0', etiqueta: 'No aplica', icono: 'minus' }]} />
      </div>
      {aplica && <div className="ck-grid ck-grid--4 ev-gineco">
        {num('gineco_menarquia_edad', 'Edad de menarquia', 6, 25)}
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="ev_gfum">Fecha de última menstruación (FUM)</label>
          <input id="ev_gfum" className="ck-input" type="date" value={f.txt('gineco_fum')} readOnly={f.ro} onChange={(e) => f.poner({ gineco_fum: e.target.value })} /></div>
        <div className="ck-field"><span className="ck-label">G · P · A</span><b className="ev-gpa">G{f.txt('gineco_gestas') || 0} P{f.txt('gineco_partos') || 0} A{f.txt('gineco_abortos') || 0}</b></div>
        {num('gineco_gestas', 'Gestas')}{num('gineco_partos', 'Partos')}{num('gineco_abortos', 'Abortos')}
        <div className="ck-field"><span className="ck-label">Citología / Papanicolaou</span>
          <label className="ck-switch ev-switch"><input type="checkbox" checked={f.si('gineco_citologia_vigente')} disabled={f.ro}
            onChange={(e) => f.poner({ gineco_citologia_vigente: e.target.checked })} /><span className="ck-switch__track" /> Vigente</label></div>
        {f.si('gineco_citologia_vigente') && <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="ev_gcf">Fecha de la última citología</label>
          <input id="ev_gcf" className="ck-input" type="date" value={f.txt('gineco_citologia_fecha')} readOnly={f.ro} onChange={(e) => f.poner({ gineco_citologia_fecha: e.target.value })} /></div>}
        <div className="ck-span-2"><Texto f={f} c="gineco_metodo_planificacion" label="Método de planificación familiar" ph="Ej: Anticonceptivos orales, DIU, ninguno..." /></div>
        <div className="ck-span-all"><Texto f={f} c="gineco_observaciones" label="Observaciones gineco-obstétricas" ph="Otras observaciones relevantes..." max={500} area /></div>
      </div>}
    </Seccion>
  );
}

const EST_VAC: [string, string, string, string][] = [['aplicada', 'Aplicada', 'check', 'ok'], ['pendiente', 'Pendiente', 'hourglass', 'warn'], ['negado', 'Negado', 'x', 'mute']];
export function Vacunas({ f }: { f: Fe }) {
  return (
    <Seccion id="vacunas" f={f}>
      <p className="ev-help">Un segundo toque deja la vacuna «sin dato».</p>
      <div className="ev-vacs">
        {VACUNAS_EVAL.map(([c, label]) => { const e = f.vac(c); return (
          <div key={c} className="ev-vac"><span className="ev-vac__lbl"><Icono n="syringe" /> {label}</span>
            <div className="ev-seg" role="group" aria-label={label}>
              {EST_VAC.map(([v, l, ic, tono]) => <button key={v} type="button" className={`ev-seg__b ev-seg__b--${tono}${e === v ? ' is-on' : ''}`} aria-pressed={e === v}
                disabled={f.ro} onClick={() => f.ponerVac(c, v)}><Icono n={ic} /> {l}</button>)}
            </div>
          </div>); })}
      </div>
      <Texto f={f} c="vac_otras" label="Otras vacunas" ph="Ej: Influenza, VPH, Varicela..." />
    </Seccion>
  );
}
