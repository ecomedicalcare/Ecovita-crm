import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { NACIONALIDADES, type OpcionesAgenda } from '@ecovita/shared';
import { Alternar, Autocompletar, Boton, BotonIcono, Icono } from '@/kit';
import { useScrollSutil } from '@/kit/useScrollSutil';
import { disponibilidad, pacientes, primerHueco, type PacienteCita, type Slot } from '../api';
import { diaCorto, dinero, h12 } from '../util';
import { AvisoDup } from './AvisoDup';
// ag-1b: el lector de Pacientes (cámara + OCR) solo se descarga al abrirlo
const ModalLector = lazy(() => import('../../pacientes/lector/ModalLector').then((m) => ({ default: m.ModalLector })));
import { lineaVacia, neto, subtotal, total, type FormCita, type Poner } from './estado';
import '@/kit/estilos/modulos/agenda.css';
import '@/kit/estilos/modulos/historia.css';

/**
 * Secciones del formulario de cita: paciente (buscar en Pacientes o escribir uno nuevo), cuándo (fecha, médico,
 * horarios libres del día y «primer hueco libre») y estudios con descuento y total.
 */
const pintarPac = (p: PacienteCita) => (<>
  <span className="hc-av" data-sexo={p.sexo ?? ''}>{`${p.nombre[0] ?? ''}${p.apellido[0] ?? ''}`.toUpperCase()}</span>
  <div className="ck-ac__t"><b>{p.nombre} {p.apellido}</b><small>{[p.codigo, p.documento, p.telefono].filter(Boolean).join(' · ')}{p.total_citas ? ` · ${p.total_citas} cita${p.total_citas === 1 ? '' : 's'}` : ''}</small></div>
</>);

/** ag-1b: cédula con su dígito verificador (como agCedulaValida del PHP) o pasaporte; y la edad por la fecha de nacimiento. */
function cedulaValida(d: string) {
  let suma = 0;
  for (let k = 0; k < 10; k++) { const m = Number(d[k]) * (k % 2 === 0 ? 1 : 2); suma += m > 9 ? m - 9 : m; }
  return (10 - (suma % 10)) % 10 === Number(d[10]);
}
function ChipDoc({ v }: { v: string }) {
  const d = v.replace(/[\s.-]/g, '');
  if (!d) return null;
  if (/^\d{11}$/.test(d)) return cedulaValida(d) ? <small className="ag-doc ag-doc--ok"><Icono n="circle-check" />Cédula válida</small>
    : <small className="ag-doc ag-doc--mal"><Icono n="triangle-alert" />El dígito verificador no coincide: revisa la cédula</small>;
  return /^[A-Za-z0-9]{5,20}$/.test(d) ? <small className="ag-doc ag-doc--info"><Icono n="book-user" />Pasaporte</small> : null;
}
const edad = (fn: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fn)) return '';
  const n = new Date(`${fn}T00:00:00`), h = new Date();
  let y = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) y--;
  return y >= 0 && y < 130 ? `${y} año${y === 1 ? '' : 's'}` : '';
};

export function Paciente({ f, poner, elegir }: { f: FormCita; poner: Poner; elegir: (p: PacienteCita | null) => void }) {
  // Cédula válida y sin nacionalidad: se sugiere «Dominicana» (se puede cambiar)
  const [lector, setLector] = useState(false);
  const leido = (l: import('@ecovita/shared').LecturaDoc) => {
    const d = l.datos;
    (['nombre', 'apellido', 'nacionalidad', 'direccion'] as const).forEach((k) => d[k] && poner(k, d[k]!));
    if (d.cedula || d.pasaporte) poner('cedula_pasaporte', (d.cedula || d.pasaporte)!);
    if (d.fechaNacimiento) poner('fecha_nacimiento', d.fechaNacimiento);
    if (d.sexo) poner('sexo', d.sexo);
  };
  const alSalirDoc = () => { const d = f.cedula_pasaporte.replace(/[\s.-]/g, ''); if (/^\d{11}$/.test(d)) { poner('cedula_pasaporte', `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}`); if (!f.nacionalidad) poner('nacionalidad', 'Dominicana'); } };
  const c = (k: 'nombre' | 'apellido' | 'telefono' | 'email' | 'cedula_pasaporte' | 'direccion' | 'nacionalidad' | 'fecha_nacimiento', extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input className="ck-input" id={`agC-${k}`} value={f[k]} onChange={(e) => poner(k, e.target.value)} {...extra} />;
  return (
    <section className="ag-form__sec">
      <h3><Icono n="user-round" /> Paciente
        {!f.paciente_id && <Boton tamano="sm" icono="scan-text" className="ag-form__lector" onClick={() => setLector(true)}>Leer cédula</Boton>}</h3>
      {f.paciente_id ? (
        <div className="ck-selected">
          <div className="ck-selected__t"><b>{f.nombre} {f.apellido}</b><small>{[f.cedula_pasaporte, f.telefono].filter(Boolean).join(' · ') || 'Ficha de paciente vinculada'}</small></div>
          <BotonIcono icono="x" etiqueta="Quitar el paciente vinculado" onClick={() => elegir(null)} />
        </div>
      ) : (
        <div className="ck-search hc-acwrap">
          <Icono n="search" />
          <Autocompletar<PacienteCita> type="search" placeholder="Buscar paciente por nombre, cédula, código o teléfono…" aria-label="Buscar paciente" buscar={pacientes} pintar={pintarPac}
            elegir={elegir} vacio={() => 'No está registrado: escribe sus datos abajo (su ficha se crea al cobrar la cita).'} />
        </div>
      )}
      <div className="ck-grid ck-grid--3 ag-form__grid">
        <label className="ck-field"><span className="ck-label">Nombre <span className="req">*</span></span>{c('nombre', { maxLength: 100, readOnly: !!f.paciente_id, autoComplete: 'off' })}</label>
        <label className="ck-field"><span className="ck-label">Apellido <span className="req">*</span></span>{c('apellido', { maxLength: 150, readOnly: !!f.paciente_id, autoComplete: 'off' })}</label>
        <label className="ck-field"><span className="ck-label">Teléfono <span className="req">*</span></span>{c('telefono', { maxLength: 20, inputMode: 'tel', placeholder: '809-000-0000' })}</label>
        <label className="ck-field"><span className="ck-label">Cédula o pasaporte</span>{c('cedula_pasaporte', { maxLength: 20, onBlur: alSalirDoc })}<ChipDoc v={f.cedula_pasaporte} /></label>
        <label className="ck-field"><span className="ck-label">Correo</span>{c('email', { maxLength: 160, type: 'email', placeholder: 'Opcional' })}</label>
        <label className="ck-field"><span className="ck-label">Nacimiento {edad(f.fecha_nacimiento) && <span className="ag-edad">· {edad(f.fecha_nacimiento)}</span>}</span>{c('fecha_nacimiento', { type: 'date' })}</label>
      </div>
      <AvisoDup f={f} elegir={elegir} />
      {lector && <Suspense fallback={null}><ModalLector abierto tipoInicial="cedula" onCerrar={() => setLector(false)} onLeido={leido} /></Suspense>}
      <details className="ag-form__mas">
        <summary>Más datos del paciente</summary>
        <div className="ck-grid ck-grid--3 ag-form__grid">
          <label className="ck-field"><span className="ck-label">Sexo</span>
            <select className="ck-select" value={f.sexo} onChange={(e) => poner('sexo', e.target.value)}><option value="">Sin indicar</option><option value="F">Femenino</option><option value="M">Masculino</option><option value="Otro">Otro</option></select></label>
          <label className="ck-field"><span className="ck-label">Nacionalidad</span>{c('nacionalidad', { maxLength: 60, list: 'agC-nacs' })}
            <datalist id="agC-nacs">{NACIONALIDADES.map((n) => <option key={n} value={n} />)}</datalist></label>
          <label className="ck-field"><span className="ck-label">Dirección</span>{c('direccion', { maxLength: 255 })}</label>
        </div>
      </details>
    </section>
  );
}

export function Horario({ f, poner, op, dur, excluir }: { f: FormCita; poner: Poner; op: OpcionesAgenda; dur: number; excluir: number }) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [msg, setMsg] = useState('');
  const [buscando, setBuscando] = useState(false);
  useEffect(() => {
    if (!f.fecha) return setSlots(null);
    let vivo = true;
    void disponibilidad(f.fecha, dur, f.medico_id ?? 0, excluir).then((r) => { if (vivo) { setSlots(r.slots); setMsg(r.mensaje); } }).catch(() => vivo && setSlots(null));
    return () => { vivo = false; };
  }, [f.fecha, f.medico_id, dur, excluir]);
  const primero = async () => {
    setBuscando(true);
    try {
      const r = await primerHueco(f.fecha || op.hoy, dur, f.medico_id ?? 0, excluir);
      if (r.encontrado && r.primero) { poner('fecha', r.primero.fecha); poner('hora', r.primero.hora); } else setMsg(r.mensaje ?? 'Sin horarios libres.');
    } finally { setBuscando(false); }
  };
  const fuera = f.hora && slots && !slots.some((s) => s.hora === f.hora);
  return (
    <section className="ag-form__sec">
      <h3><Icono n="calendar-clock" /> Cuándo <small>{dur} min</small></h3>
      <div className="ck-grid ck-grid--3 ag-form__grid">
        <label className="ck-field"><span className="ck-label">Fecha <span className="req">*</span></span><input type="date" className="ck-input" value={f.fecha} onChange={(e) => poner('fecha', e.target.value)} /></label>
        <label className="ck-field"><span className="ck-label">Hora <span className="req">*</span></span><input type="time" className="ck-input" step={300} value={f.hora} onChange={(e) => poner('hora', e.target.value)} /></label>
        <label className="ck-field"><span className="ck-label">Médico</span>
          <select className="ck-select" value={f.medico_id ?? ''} onChange={(e) => poner('medico_id', Number(e.target.value) || null)}>
            <option value="">Sin asignar</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{m.titulo} {m.nombre} {m.apellido}{m.especialidad ? ` · ${m.especialidad}` : ''}</option>)}
          </select></label>
      </div>
      <div className="ag-slots">
        <Boton variante="soft" tamano="sm" icono="sparkles" ocupado={buscando} onClick={() => void primero()}>Primer hueco libre</Boton>
        {f.fecha && slots && <span className="ck-hint">{diaCorto(f.fecha)} · {slots.filter((s) => s.disponible).length} horarios libres</span>}
      </div>
      {slots && slots.length > 0 && <ListaSlots slots={slots} hora={f.hora} poner={(h) => poner('hora', h)} />}
      {(msg || fuera) && <p className="ck-hint"><Icono n="info" /> {fuera ? 'La hora elegida está fuera de los horarios libres del día (se puede agendar igual).' : msg}</p>}
    </section>
  );
}

export function Estudios({ f, poner, op }: { f: FormCita; poner: Poner; op: OpcionesAgenda }) {
  const set = (i: number, c: Partial<FormCita['estudios'][number]>) => poner('estudios', f.estudios.map((e, k) => (k === i ? { ...e, ...c } : e)));
  return (
    <section className="ag-form__sec">
      <h3><Icono n="clipboard-list" /> Estudios</h3>
      <datalist id="agEstudiosList">{op.estudios.map((e) => <option key={e.id} value={e.nombre} />)}</datalist>
      {f.estudios.map((e, i) => (
        <div key={i} className="ag-linea">
          <input className="ck-input" list="agEstudiosList" placeholder="Estudio o servicio" aria-label="Estudio" value={e.estudio} onChange={(x) => {
            const it = op.estudios.find((o) => o.nombre === x.target.value);
            set(i, { estudio: x.target.value, item_id: it?.id ?? null, ...(it && it.precio != null && !e.costo ? { costo: String(it.precio) } : {}) });
          }} />
          <input className="ck-input ag-linea__costo" inputMode="decimal" placeholder="0.00" aria-label="Costo" value={e.costo} onChange={(x) => set(i, { costo: x.target.value.replace(/[^\d.]/g, '') })} />
          <BotonIcono icono="percent" etiqueta={e.descuento_tipo === 'ninguno' ? 'Descuento solo para este estudio' : 'Quitar el descuento de este estudio'}
            className={`ag-linea__desc-btn${e.descuento_tipo !== 'ninguno' ? ' is-on' : ''}`} aria-pressed={e.descuento_tipo !== 'ninguno'}
            onClick={() => set(i, e.descuento_tipo === 'ninguno' ? { descuento_tipo: 'porcentaje' } : { descuento_tipo: 'ninguno', descuento_valor: '' })} />
          <select className="ck-select ag-linea__med" aria-label="Médico de este estudio" value={e.medico_id ?? ''} onChange={(x) => set(i, { medico_id: Number(x.target.value) || null })}>
            <option value="">Médico de la cita</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{m.titulo} {m.nombre} {m.apellido}</option>)}
          </select>
          <BotonIcono icono="x" etiqueta="Quitar este estudio" disabled={f.estudios.length === 1} onClick={() => poner('estudios', f.estudios.filter((_, k) => k !== i))} />
          {e.descuento_tipo !== 'ninguno' && (
            <div className="ag-linea__desc">
              <Icono n="tag" /><span>Descuento de este estudio</span>
              <span className="ag-linea__tipo" role="radiogroup" aria-label="Tipo de descuento">
                {(['porcentaje', 'monto'] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={e.descuento_tipo === k} onClick={() => set(i, { descuento_tipo: k })}>{k === 'porcentaje' ? '%' : 'RD$'}</button>)}
              </span>
              <input className="ck-input" inputMode="decimal" aria-label="Valor del descuento de este estudio" placeholder={e.descuento_tipo === 'porcentaje' ? '10' : '500'} value={e.descuento_valor}
                onChange={(x) => set(i, { descuento_valor: x.target.value.replace(/[^\d.]/g, '') })} />
              <b className="ag-linea__neto">{e.costo ? <><small>{dinero(Number(e.costo) || 0)}</small>{dinero(neto(e))}</> : '—'}</b>
            </div>
          )}
        </div>
      ))}
      <Boton variante="ghost" tamano="sm" icono="plus" onClick={() => poner('estudios', [...f.estudios, lineaVacia()])}>Agregar estudio</Boton>
      <div className="ag-total">
        <Alternar etiqueta="Descuento de la cita" valor={f.descuento_tipo} onCambiar={(v) => poner('descuento_tipo', v as FormCita['descuento_tipo'])}
          opciones={[{ valor: 'ninguno', etiqueta: 'Sin descuento' }, { valor: 'porcentaje', etiqueta: '%' }, { valor: 'monto', etiqueta: 'RD$' }]} />
        {f.descuento_tipo !== 'ninguno' && <>
          <input className="ck-input ag-total__v" inputMode="decimal" aria-label="Valor del descuento" placeholder={f.descuento_tipo === 'porcentaje' ? '10' : '500'} value={f.descuento_valor} onChange={(x) => poner('descuento_valor', x.target.value.replace(/[^\d.]/g, ''))} />
          <input className="ck-input" aria-label="Motivo del descuento" placeholder="Motivo (opcional)" maxLength={150} value={f.descuento_motivo} onChange={(x) => poner('descuento_motivo', x.target.value)} />
        </>}
        <span className="ag-total__n">{f.descuento_tipo !== 'ninguno' && <small>{dinero(subtotal(f))}</small>}<b>{dinero(total(f))}</b></span>
      </div>
    </section>
  );
}

/** Los horarios del día: sin barra nativa, con los bordes que se desvanecen y la rayita fina del kit; el elegido queda a la vista. */
function ListaSlots({ slots, hora, poner }: { slots: Slot[]; hora: string; poner: (h: string) => void }) {
  const caja = useRef<HTMLDivElement>(null), lista = useRef<HTMLDivElement>(null);
  useScrollSutil(lista, caja, [slots.length]);
  useEffect(() => { lista.current?.querySelector<HTMLElement>('.ag-slot.is-on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [hora, slots.length]);
  return (
    <div className="ag-slots__caja" ref={caja}>
      <div className="ag-slots__lista" ref={lista} role="listbox" aria-label="Horarios del día">
        {slots.map((s) => (
          <button key={s.hora} type="button" role="option" aria-selected={hora === s.hora} disabled={!s.disponible}
            className={`ag-slot${hora === s.hora ? ' is-on' : ''}`} onClick={() => poner(s.hora)}>{h12(s.hora)}</button>
        ))}
      </div>
    </div>
  );
}
