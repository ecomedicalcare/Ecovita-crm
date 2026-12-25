import { useEffect, useRef } from 'react';
import { MOTIVOS_EVAL, type EmpresaEval, type FormEval } from '@ecovita/shared';
import { Campo, Interruptor, Seleccion, toast } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Bloque } from '../../historia/Bloque';
import { AYUDA, ENTERA, LEER, LEER_LISTA, OPCIONES, REJA3 } from '../clases';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección 2: motivo por categorías (Laboral, Estudios, Migración, Viajes, Salud, Otro) que despliegan sus opciones y un
 * espacio para el motivo real. Laboral agrega los datos de la empresa solicitante: se llenan con la empresa elegida
 * (la misma de «Médico, empresa y vigencia») sin pisar lo escrito a mano, y se puede guardar el contacto en la ficha de la empresa.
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
  const antes = useRef<EmpresaEval | undefined>(undefined); // la empresa de antes: sus datos se reemplazan, lo escrito a mano no
  const alternarCat = (c: string) => f.setMotivo({ ...m, cat: m.cat.includes(c) ? m.cat.filter((x) => x !== c) : [...m.cat, c] });
  const alternarOp = (o: string) => f.setMotivo({ ...m, op: m.op.includes(o) ? m.op.filter((x) => x !== o) : [...m.op, o] });
  const ponerTxt = (c: string, t: string) => f.setMotivo({ ...m, txt: { ...m.txt, [c]: t } });

  // Al cambiar de empresa se completan sus datos (solo lo vacío o lo que había puesto la empresa anterior)
  useEffect(() => {
    if (f.ro || !f.laboral) return;
    const cambio: Record<string, string> = {}, de = antes.current;
    antes.current = emp;
    const destino = (n: string, c: string) => (n ? n + (c ? ` (${c})` : '') : '');
    for (const [c, , , ks] of LAB) {
      if (!ks.length) continue;
      const v = dato(emp, ks), actual = f.txt(c);
      if (!actual.trim() || (de && actual === dato(de, ks))) cambio[c] = v;
    }
    const nombre = cambio.lab_empresa_nombre ?? f.txt('lab_empresa_nombre'), contacto = cambio.lab_contacto ?? f.txt('lab_contacto');
    // La autorización sigue a la empresa: si quedaba la anterior, el paciente firmaba para otra (BTN-001)
    const dest = f.txt('aut_destinatario'), correo = f.txt('aut_correo'), lab = (c: string) => cambio[c] ?? f.txt(c);
    if (!dest.trim() || (de && (dest === destino(f.txt('lab_empresa_nombre'), f.txt('lab_contacto')) || dest === destino(dato(de, ['nombre']), dato(de, ['contacto_nombre']))))) cambio.aut_destinatario = destino(nombre, contacto);
    if (!correo.trim() || (de && (correo === f.txt('lab_correo') || correo === dato(de, ['contacto_email', 'email'])))) cambio.aut_correo = lab('lab_correo');
    if (de && f.txt('firma_paciente_img') && (lab('aut_destinatario') !== dest || lab('aut_correo') !== correo))
      toast('warn', 'Cambió a quién se envían los resultados y el paciente ya había firmado: pídele que firme de nuevo.');
    if (Object.keys(cambio).some((k) => cambio[k] !== f.txt(k))) f.poner(cambio);
  }, [f.empresa, f.laboral]); // eslint-disable-line react-hooks/exhaustive-deps

  const pares: [string, keyof EmpresaEval][] = [['lab_contacto', 'contacto_nombre'], ['lab_contacto_cargo', 'contacto_cargo'], ['lab_correo', 'contacto_email'], ['lab_telefono', 'telefono']];
  const falta = emp && pares.some(([c, col]) => f.txt(c) && !emp[col] && !(col === 'contacto_email' && f.txt(c) === emp.email));
  return (
    <Seccion id="motivo" f={f}>
      {!f.ro && <p className={AYUDA}>Elige el tipo de certificado y luego el motivo exacto. Si no está en la lista, escríbelo.</p>}
      <GrupoOpciones etiqueta="Tipo de certificado" multiple columnas={3} className="xxs:grid-cols-1">
        {MOTIVOS_EVAL.map(([c, t, ic, ops]) => { const on = m.cat.includes(c), n = m.op.filter((o) => ops.some(([k]) => k === o)).length; return (
          <Opcion key={c} multiple icono={ic} className={LEER} seleccionado={on} disabled={f.ro} detalle={on && n > 0 ? `${n} motivo${n === 1 ? '' : 's'}` : undefined} onClick={() => alternarCat(c)}>{t}</Opcion>); })}
      </GrupoOpciones>
      {MOTIVOS_EVAL.filter(([c]) => m.cat.includes(c)).map(([c, t, ic, ops]) => (
        <Bloque key={c} titulo={t} icono={ic}>
          {ops.length > 0 && <GrupoOpciones etiqueta={`Motivos de ${t}`} multiple columnas={2} className={OPCIONES}>{ops.map(([k, l]) => (
            <Opcion key={k} multiple className={LEER} seleccionado={m.op.includes(k)} disabled={f.ro} onClick={() => alternarOp(k)}>{l}</Opcion>))}</GrupoOpciones>}
          <Campo maxLength={c === 'otro' ? 120 : 300} readOnly={f.ro} value={m.txt[c] ?? ''} aria-label={`Detalle de ${t}`}
            placeholder={f.ro ? undefined : c === 'otro' ? 'Escribe el motivo real de la solicitud…' : 'Otro motivo o detalle (país, institución, tipo de residencia…)'}
            onChange={(e) => ponerTxt(c, e.target.value)} />
        </Bloque>))}
      {f.laboral && <Bloque titulo="Empresa solicitante" icono="building-2">
        <div className={REJA3}>
          {d.empresas.length > 0 && <Seleccion className={`${ENTERA} ${LEER_LISTA}`} etiqueta="Empresa registrada" ayuda="Al elegirla se completan sus datos. Es la misma de «Médico, empresa y vigencia»."
            valor={String(f.empresa ?? '')} deshabilitada={f.ro} onCambiar={(v) => f.setEmpresa(Number(v) || null)}
            opciones={[{ valor: '', etiqueta: 'Otra empresa (escribe el nombre)' }, ...d.empresas.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />}
          {LAB.map(([c, l, tipo]) => <Campo key={c} id={`ev_${c}`} etiqueta={l} type={tipo || 'text'} maxLength={150} value={f.txt(c)} readOnly={f.ro} onChange={(e) => f.poner({ [c]: e.target.value })} />)}
        </div>
        {falta && d.perm.empresas && !f.ro && <div className="mt-2"><Interruptor etiqueta="Guardar el contacto en la ficha de la empresa (solo los datos que le falten)" checked={f.guardarEmp} onChange={(e) => f.setGuardarEmp(e.target.checked)} /></div>}
      </Bloque>}
    </Seccion>
  );
}
