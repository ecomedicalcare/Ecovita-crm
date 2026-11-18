import { useEffect, useState } from 'react';
import type { FirmaMedicoEval, FormEval } from '@ecovita/shared';
import { Icono } from '@/kit';
import { firmaMedico } from '../api';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección 15 en tres tarjetas: médico que firma (ficha, firma y sello traídos por la API, nunca por ruta pública),
 * empresa con su ficha y vigencia en días con la línea «finaliza → vence» (corregir un dato no extiende la vigencia).
 */
const OPCIONES = [30, 60, 90, 180];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fmt = (d: Date) => `${String(d.getDate()).padStart(2, '0')} ${MESES[d.getMonth()]} ${d.getFullYear()}`;

function Vigencia({ f, d }: { f: Fe; d: FormEval }) {
  const [otro, setOtro] = useState(!OPCIONES.includes(d.dias_vigencia) && d.dias_vigencia > 0);
  const dias = f.dias, hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const mantiene = d.estado === 'finalizado' && d.fecha_vencimiento && d.dias_vigencia === dias;
  const vence = mantiene ? new Date(`${d.fecha_vencimiento}T00:00:00`) : new Date(hoy.getTime() + dias * 864e5);
  const quedan = Math.round((vence.getTime() - hoy.getTime()) / 864e5), ini = new Date(vence.getTime() - dias * 864e5);
  const pct = mantiene ? Math.min(100, Math.max(0, ((dias - quedan) / dias) * 100)) : 0;
  const tono = !mantiene ? 'is-pend' : quedan < 0 ? 'is-danger' : quedan <= 15 ? 'is-warn' : 'is-ok';
  return (
    <article className="ev-cc ev-cc--vig">
      <header className="ev-cc__h"><span className="ev-cc__ico"><Icono n="timer" /></span><div><span className="ev-cc__t">Tiempo de vigencia</span><small>Empieza a contar el día que se finaliza la evaluación</small></div></header>
      <div className="ev-vigseg" role="radiogroup" aria-label="Tiempo de vigencia">
        {OPCIONES.map((o) => <button key={o} type="button" role="radio" aria-checked={!otro && dias === o} className={`ev-vigseg__op${!otro && dias === o ? ' is-on' : ''}`} disabled={f.ro}
          onClick={() => { setOtro(false); f.setDias(o); }}><b>{o}</b> días</button>)}
        <label className={`ev-vigseg__op ev-vigseg__op--custom${otro ? ' is-on' : ''}`}>Otro
          <input type="number" min={1} max={3650} placeholder="días" aria-label="Días de vigencia" value={otro && dias ? dias : ''} readOnly={f.ro}
            onFocus={() => setOtro(true)} onChange={(e) => { setOtro(true); f.setDias(Math.min(3650, Math.max(0, Number(e.target.value) || 0))); }} /></label>
      </div>
      {dias > 0 && <div className={`ev-vigline ${tono}`}>
        <div className="ev-vigline__p"><span className="ev-vigline__k"><Icono n={mantiene ? 'circle-check' : 'flag'} /></span><div><small>{mantiene ? 'Finalizada' : 'Empieza'}</small><b>{mantiene ? fmt(ini) : 'Al finalizar'}</b></div></div>
        <div className="ev-vigline__bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /><span>{dias} días</span></div>
        <div className="ev-vigline__p ev-vigline__p--fin"><div><small>{mantiene ? (quedan < 0 ? 'Venció' : 'Vence') : 'Vencería'}</small><b>{fmt(vence)}</b></div><span className="ev-vigline__k"><Icono n="calendar-check" /></span></div>
        <p className="ev-vigline__nota">{mantiene ? (quedan < 0 ? `Vencida hace ${-quedan} día${quedan === -1 ? '' : 's'}` : quedan === 0 ? 'Vence hoy' : `Quedan ${quedan} día${quedan === 1 ? '' : 's'}`) : `Si finalizas hoy, vence el ${fmt(vence)}.`}</p>
      </div>}
    </article>
  );
}

export function Cierre({ f, d }: { f: Fe; d: FormEval }) {
  const [img, setImg] = useState<FirmaMedicoEval | null>(null);
  const med = d.medicos.find((m) => m.id === f.medico), emp = d.empresas.find((e) => e.id === f.empresa);
  useEffect(() => { setImg(null); if (f.medico) void firmaMedico(f.medico).then(setImg).catch(() => setImg({ firma: null, sello: null, sello_forma: '' })); }, [f.medico]);
  const filaEmp = (ic: string, l: string, v: string) => (v ? <div className="ev-emp__r" key={l}><Icono n={ic} /><span>{l}</span><b>{v}</b></div> : null);
  return (
    <Seccion id="cierre" f={f}>
      <div className="ev-cierre">
        <article className="ev-cc ev-cc--med">
          <header className="ev-cc__h"><span className="ev-cc__ico"><Icono n="user-round-check" /></span><div><label className="ev-cc__t" htmlFor="ev_med">Médico que firma</label><small>Su firma y sello salen al pie del PDF</small></div></header>
          <select id="ev_med" className="ck-select" value={f.medico ?? ''} disabled={f.ro} onChange={(e) => f.setMedico(Number(e.target.value) || null)}>
            <option value="">— Usar médico del sistema —</option>
            {d.medicos.map((m) => <option key={m.id} value={m.id}>{`${m.titulo} ${m.nombre}${m.especialidad ? ` — ${m.especialidad}` : ''}`}</option>)}
          </select>
          {med ? <div className="ev-medcard"><b>{med.titulo} {med.nombre}</b><small>{[med.especialidad, med.exequatur && `Exequátur ${med.exequatur}`].filter(Boolean).join(' · ')}</small>
            {!img ? <div className="eco-esqueleto" aria-busy="true"><i /></div> : img.firma || img.sello ? <div className="ev-medfirma">
              {img.firma && <figure><figcaption>Firma</figcaption><img src={img.firma} alt="Firma del médico" /></figure>}
              {img.sello ? <figure><figcaption>Sello</figcaption><img src={img.sello} alt="Sello del médico" /></figure> : <span className="ev-help"><Icono n="info" /> Sin sello registrado (Médicos → Firma y sello).</span>}
            </div> : <div className="ev-medfirma ev-medfirma--warn"><Icono n="triangle-alert" /> Este médico no tiene firma digital registrada (Médicos → Firma y sello).</div>}
          </div> : <p className="ev-cc__vacio"><Icono n="info" /> Si no eliges, firma el médico asignado a tu usuario.</p>}
        </article>
        {d.empresas.length > 0 && <article className="ev-cc ev-cc--emp">
          <header className="ev-cc__h"><span className="ev-cc__ico"><Icono n="building-2" /></span><div><label className="ev-cc__t" htmlFor="ev_emp">Empresa <span className="ev-opt">opcional</span></label><small>Salud ocupacional · sale en el PDF solo si aplica</small></div></header>
          <select id="ev_emp" className="ck-select" value={f.empresa ?? ''} disabled={f.ro} onChange={(e) => f.setEmpresa(Number(e.target.value) || null)}>
            <option value="">— No aplica (particular) —</option>{d.empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select>
          {emp ? <div className="ev-emp"><div className="ev-emp__h"><Icono n="building-2" /><b>{emp.nombre}</b>{emp.nombre_comercial && emp.nombre_comercial !== emp.nombre && <small>{emp.nombre_comercial}</small>}</div>
            {filaEmp('hash', 'RNC', emp.rnc)}{filaEmp('phone', 'Teléfono', emp.telefono)}{filaEmp('mail', 'Correo', emp.email)}{filaEmp('map-pin', 'Dirección', emp.direccion)}
            {filaEmp('user-round', 'Contacto RR. HH.', [emp.contacto_nombre, emp.contacto_cargo].filter(Boolean).join(' · '))}{filaEmp('mail', 'Correo del contacto', emp.contacto_email)}
          </div> : <p className="ev-cc__vacio"><Icono n="info" /> Se llena sola con la empresa del paciente; cámbiala si la evaluación es para otra.</p>}
        </article>}
        <Vigencia f={f} d={d} />
      </div>
    </Seccion>
  );
}
