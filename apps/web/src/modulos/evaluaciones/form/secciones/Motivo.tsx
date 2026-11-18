import { useEffect, useRef } from 'react';
import { MOTIVOS_EVAL, type EmpresaEval, type FormEval } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección 2: motivo por categorías (Laboral, Estudios, Migración, Viajes, Salud, Otro) que despliegan sus opciones y un
 * espacio para el motivo real. Laboral agrega los datos de la empresa solicitante: se llenan con la empresa elegida
 * (la misma del paso 15) sin pisar lo escrito a mano, y se puede guardar el contacto en la ficha de la empresa.
 */
const LAB: [string, string, string, (keyof EmpresaEval)[]][] = [
  ['lab_empresa_nombre', 'Nombre de la empresa', '', ['nombre']], ['lab_puesto', 'Puesto al que aplica o que desempeña', '', []],
  ['lab_departamento', 'Departamento o área de trabajo', '', []], ['lab_contacto', 'Contacto de Recursos Humanos', '', ['contacto_nombre']],
  ['lab_contacto_cargo', 'Cargo del contacto', '', ['contacto_cargo']], ['lab_correo', 'Correo de Recursos Humanos', 'email', ['contacto_email', 'email']],
  ['lab_telefono', 'Teléfono de la empresa', 'tel', ['contacto_telefono', 'telefono']],
];
const dato = (e: EmpresaEval | undefined, ks: (keyof EmpresaEval)[]) => { for (const k of ks) if (e?.[k]) return String(e[k]); return ''; };

export function Motivo({ f, d }: { f: Fe; d: FormEval }) {
  const m = f.motivo, emp = d.empresas.find((x) => x.id === f.empresa);
  const auto = useRef<Record<string, string>>({});
  const alternarCat = (c: string) => f.setMotivo({ ...m, cat: m.cat.includes(c) ? m.cat.filter((x) => x !== c) : [...m.cat, c] });
  const alternarOp = (o: string) => f.setMotivo({ ...m, op: m.op.includes(o) ? m.op.filter((x) => x !== o) : [...m.op, o] });
  const ponerTxt = (c: string, t: string) => f.setMotivo({ ...m, txt: { ...m.txt, [c]: t } });

  // Al cambiar de empresa se completan sus datos (solo lo vacío o lo que había puesto la empresa anterior)
  useEffect(() => {
    if (f.ro || !f.laboral) return;
    const cambio: Record<string, string> = {};
    for (const [c, , , ks] of LAB) {
      if (!ks.length) continue;
      const v = dato(emp, ks), actual = f.txt(c);
      if (!actual.trim() || actual === auto.current[c]) { cambio[c] = v; auto.current[c] = v; }
    }
    const nombre = cambio.lab_empresa_nombre ?? f.txt('lab_empresa_nombre'), contacto = cambio.lab_contacto ?? f.txt('lab_contacto');
    if (!f.txt('aut_destinatario').trim() && nombre) cambio.aut_destinatario = nombre + (contacto ? ` (${contacto})` : '');
    if (!f.txt('aut_correo').trim() && (cambio.lab_correo ?? f.txt('lab_correo'))) cambio.aut_correo = cambio.lab_correo ?? f.txt('lab_correo');
    if (Object.keys(cambio).some((k) => cambio[k] !== f.txt(k))) f.poner(cambio);
  }, [f.empresa, f.laboral]); // eslint-disable-line react-hooks/exhaustive-deps

  const pares: [string, keyof EmpresaEval][] = [['lab_contacto', 'contacto_nombre'], ['lab_contacto_cargo', 'contacto_cargo'], ['lab_correo', 'contacto_email'], ['lab_telefono', 'telefono']];
  const falta = emp && pares.some(([c, col]) => f.txt(c) && !emp[col] && !(col === 'contacto_email' && f.txt(c) === emp.email));
  return (
    <Seccion id="motivo" f={f}>
      <p className="ev-help">Elige el tipo de certificado y luego marca el motivo exacto. Puedes escribir el motivo real si no está en la lista.</p>
      <div className="ev-mcats" role="group" aria-label="Tipo de certificado">
        {MOTIVOS_EVAL.map(([c, t, ic, ops]) => { const on = m.cat.includes(c), n = m.op.filter((o) => ops.some(([k]) => k === o)).length; return (
          <button key={c} type="button" className={`ev-mcat${on ? ' is-on' : ''}`} aria-pressed={on} disabled={f.ro} onClick={() => alternarCat(c)}>
            <span className="ev-mcat__ico"><Icono n={ic} /></span><span className="ev-mcat__t">{t}</span>
            {on && (n > 0 || (m.txt[c] ?? '').trim()) && <span className="ev-mcat__n">{n || '✓'}</span>}
          </button>); })}
      </div>
      {MOTIVOS_EVAL.filter(([c]) => m.cat.includes(c)).map(([c, t, ic, ops]) => (
        <div key={c} className="ev-mpanel">
          <div className="ev-mpanel__h"><Icono n={ic} /> <b>{t}</b>{ops.length > 0 && <small>Marca uno o varios</small>}</div>
          {ops.length > 0 && <div className="ev-mops">{ops.map(([k, l]) => (
            <label key={k} className="ev-mop"><input type="checkbox" checked={m.op.includes(k)} disabled={f.ro} onChange={() => alternarOp(k)} /><span>{l}</span></label>))}</div>}
          <input className="ck-input" maxLength={c === 'otro' ? 120 : 300} readOnly={f.ro} value={m.txt[c] ?? ''} aria-label={`Detalle de ${t}`}
            placeholder={c === 'otro' ? 'Escribe el motivo real de la solicitud…' : 'Otro motivo o detalle (ej.: país, institución, tipo de residencia)…'}
            onChange={(e) => ponerTxt(c, e.target.value)} />
          {c === 'laboral' && <div className="ev-lab">
            <div className="ev-lab__h"><Icono n="building-2" /> <b>Datos de la empresa solicitante</b></div>
            <div className="ck-grid ck-grid--3">
              {d.empresas.length > 0 && <div className="ck-field ck-span-all"><label className="ck-label" htmlFor="ev_lab_emp">Empresa registrada</label>
                <select id="ev_lab_emp" className="ck-select" value={f.empresa ?? ''} disabled={f.ro} onChange={(e) => f.setEmpresa(Number(e.target.value) || null)}>
                  <option value="">— Otra empresa (escribe el nombre) —</option>{d.empresas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
                <span className="ck-hint">Al elegirla se completan sus datos. Es la misma empresa del paso 15.</span></div>}
              {LAB.map(([c, l, tipo]) => <div key={c} className="ck-field"><label className="ck-label" htmlFor={`ev_${c}`}>{l}</label>
                <input id={`ev_${c}`} className="ck-input" type={tipo || 'text'} maxLength={150} value={f.txt(c)} readOnly={f.ro} onChange={(e) => f.poner({ [c]: e.target.value })} /></div>)}
            </div>
            {falta && d.perm.empresas && !f.ro && <label className="ck-switch ev-switch ev-lab__guardar"><input type="checkbox" checked={f.guardarEmp} onChange={(e) => f.setGuardarEmp(e.target.checked)} />
              <span className="ck-switch__track" /> Guardar el contacto en la ficha de la empresa (solo los datos que le falten)</label>}
          </div>}
        </div>))}
    </Seccion>
  );
}
