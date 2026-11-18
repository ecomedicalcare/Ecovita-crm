import type { PrepFirmaDl } from '@ecovita/shared';
import { Boton, Icono, confirmar, toast } from '@/kit';
import type { EstadoFirma } from './estado';

/** Panel lateral del personal (consentimiento_informado.php · #docFirmaSection): pasos que se marcan solos y «Firmar y guardar». */
const PAR = ['Madre', 'Padre', 'Tutor legal', 'Cónyuge', 'Hijo/a', 'Hermano/a', 'Curador/a'];
export function Panel({ d, e, abrirKiosco, abrirPad, guardar }: { d: PrepFirmaDl; e: EstadoFirma; abrirKiosco: () => void; abrirPad: (q: 'paciente' | 'testigo') => void; guardar: () => void }) {
  const P = e.pasos, n = (k: string) => Object.keys(P).indexOf(k) + 1;
  const cls = (k: string) => { const x = P[k]!; const opcVacio = !x.req && (k === 'medico' ? !x.ok : !!x.vacio); return `dlf-paso${x.ok && !opcVacio ? ' is-ok' : ''}${opcVacio ? ' is-opcional' : ''}${k === 'testigo' ? (x.req ? ' is-req' : ' is-opc') : ''}`; };
  const Num = ({ k }: { k: string }) => <span className="dlf-paso__n" aria-hidden="true"><b>{n(k)}</b><Icono n="check" /></span>;
  const repSet = (k: 'nombre' | 'par' | 'ced', v: string) => e.setRep({ ...e.rep, [k]: v });
  const tesSet = (k: 'nombre' | 'ced', v: string) => e.setTes({ ...e.tes, [k]: v });
  const marcar = (pt: string, on: boolean) => { document.getElementById('dlfPuntos')?.classList.remove('is-falta'); e.setPuntos(on ? [...e.puntos, pt] : e.puntos.filter((x) => x !== pt)); };
  const pp = e.total ? e.hechos / e.total : 0;
  return <>
    <section className="ck-card dlf-card dlf-kcta"><div className="dlf-kcta__ico"><Icono n="tablet" /></div>
      <div><b>Entregar al paciente</b><small>Pantalla completa: lee a su ritmo, confirma y firma. Tú sales manteniendo presionado el candado.</small></div>
      <Boton variante="primary" icono="maximize" onClick={abrirKiosco}>Empezar</Boton></section>
    <section className={`ck-card dlf-card doc-firma-section${e.todo ? ' is-listo' : ''}`} id="docFirmaSection">
      <header className="dlf-prog"><h3 className="dlf-card__t"><Icono n="signature" /> O firmar aquí con el pad</h3>
        <div className="dlf-prog__barra" aria-hidden="true"><i style={{ transform: `scaleX(${pp.toFixed(3)})` }} /></div>
        <small aria-live="polite">{e.todo ? 'Todo listo para firmar' : `${e.hechos} de ${e.total} pasos listos`}</small></header>
      <ol className="dlf-pasos">
        <li className={cls('medico')} data-paso="medico"><Num k="medico" /><div className="dlf-paso__c"><div className="dl-medico-field">
          <label htmlFor="medicoSelect">Médico que realiza el procedimiento{!d.opc.medico_req && <small> (opcional)</small>}</label>
          <select id="medicoSelect" className="ck-select" value={e.medicoId} onChange={(x) => e.setMedicoId(x.target.value)}><option value="">— Seleccionar médico —</option>
            {d.medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
          <small>Su firma y CMD salen en «Por la institución».</small></div></div></li>
        <li className={cls('quien')} data-paso="quien"><Num k="quien" /><div className="dlf-paso__c">
          <div className="dlf-quien"><span className="ck-label">¿Quién firma?</span>
            <div className="ck-seg" role="radiogroup" aria-label="Quién firma">{([['paciente', 'user-round', 'El paciente'], ['representante', 'users', 'Representante']] as const).map(([v, ico, t]) =>
              <button key={v} type="button" className={`ck-seg__btn${e.tipo === v ? ' is-active' : ''}`} role="radio" aria-checked={e.tipo === v}
                onClick={() => { e.setTipo(v); if (v === 'representante') window.setTimeout(() => document.getElementById('dlfRepNombre')?.focus(), 30); }}><Icono n={ico} /> {t}</button>)}</div>
            {d.es_menor && <p className="dlf-nota dlf-nota--pend"><Icono n="info" /> Es menor de edad ({d.paciente.edad} años; la mayoría de edad es {d.opc.mayoria}): firma su madre, padre o tutor legal.</p>}</div>
          {e.esRep && <div className="dlf-rep">
            <label className="ck-field"><span className="ck-label">Nombre del representante</span><input type="text" className="ck-input" id="dlfRepNombre" maxLength={160} autoComplete="off" value={e.rep.nombre} onChange={(x) => repSet('nombre', x.target.value)} /></label>
            <div className="dlf-2"><label className="ck-field"><span className="ck-label">Parentesco o condición</span><input type="text" className="ck-input" id="dlfRepPar" maxLength={60} list="dlfParentescos" autoComplete="off" placeholder="Madre, tutor legal…" value={e.rep.par} onChange={(x) => repSet('par', x.target.value)} /></label>
              <label className="ck-field"><span className="ck-label">Cédula {!d.opc.rep_cedula_req && <small>(opcional)</small>}</span><input type="text" className="ck-input" id="dlfRepCed" maxLength={40} autoComplete="off" inputMode="numeric" value={e.rep.ced} onChange={(x) => repSet('ced', x.target.value)} /></label></div>
          </div>}
          <datalist id="dlfParentescos">{PAR.map((p) => <option key={p} value={p} />)}</datalist></div></li>
        {d.plantilla.puntos.length > 0 && <li className={cls('puntos')} data-paso="puntos"><Num k="puntos" /><div className="dlf-paso__c">
          <fieldset className="dlf-puntos" id="dlfPuntos"><legend className="ck-label">Confirma con el paciente <small>({e.puntos.length} de {d.plantilla.puntos.length})</small></legend>
            {d.plantilla.puntos.map((pt, i) => { const on = e.puntos.includes(pt); return <label key={i} className={`dlf-punto${on ? ' is-on' : ''}`}>
              <input type="checkbox" checked={on} onChange={(x) => marcar(pt, x.target.checked)} /><span className="dlf-punto__box"><Icono n="check" /></span><span>{pt}</span></label>; })}</fieldset></div></li>}
        <li className={cls('firma')} data-paso="firma"><Num k="firma" /><div className="dlf-paso__c">
          <label className="ck-field"><span className="ck-label">Nombre del paciente, como figurará</span><input type="text" className="ck-input" id="nombrePacienteFirma" value={e.nombre} maxLength={255} placeholder="Nombre completo" onChange={(x) => e.setNombre(x.target.value)} /></label>
          {!e.firmaPac ? <div className="firma-trigger-wrap"><button type="button" className="firma-trigger-btn dlf-pad-btn" onClick={() => abrirPad('paciente')}><Icono n="pen-line" /> <span>{e.esRep ? 'Abrir pad · firma del representante' : 'Abrir pad de firma'}</span></button></div>
            : <div className="firma-preview-wrap"><div className="firma-preview-label">Firma registrada <Icono n="circle-check" /></div><div className="firma-preview-box"><img className="firma-preview-img" src={e.firmaPac} alt="Firma" />
              <button type="button" className="firma-clear-btn" onClick={() => void confirmar({ title: '¿Cambiar la firma?', text: 'Se quita la firma registrada y puede dibujarla de nuevo.', icon: 'question', confirmButtonColor: '#dc2626', confirmButtonText: 'Sí, cambiar' }).then((r) => r.isConfirmed && e.setFirmaPac(''))}><Icono n="x" /> Cambiar</button></div></div>}
        </div></li>
        {d.opc.testigo !== 'oculto' && <li className={cls('testigo')} data-paso="testigo"><Num k="testigo" /><div className="dlf-paso__c">
          <details className="dlf-testigo" open={d.opc.testigo === 'obligatorio' || undefined}><summary><Icono n="eye" /> {d.opc.testigo === 'obligatorio' ? <>Testigo <small>(obligatorio)</small></> : <>Agregar testigo <small>(opcional)</small></>}</summary>
            <div className="dlf-2"><label className="ck-field"><span className="ck-label">Nombre del testigo</span><input type="text" className="ck-input" id="dlfTesNombre" maxLength={160} autoComplete="off" value={e.tes.nombre} onChange={(x) => tesSet('nombre', x.target.value)} /></label>
              <label className="ck-field"><span className="ck-label">Cédula</span><input type="text" className="ck-input" maxLength={40} autoComplete="off" inputMode="numeric" value={e.tes.ced} onChange={(x) => tesSet('ced', x.target.value)} /></label></div>
            <div className="dlf-tes-firma">{e.tes.firma && <img src={e.tes.firma} alt="Firma del testigo" />}
              <Boton variante="soft" tamano="sm" icono="pen-line" id="dlfTesBtn" onClick={() => { if (!e.tes.nombre.trim()) { document.getElementById('dlfTesNombre')?.focus(); toast('warn', 'Escribe primero el nombre del testigo'); return; } abrirPad('testigo'); }}>
                {e.tes.firma ? 'Cambiar firma del testigo' : 'Firma del testigo'}</Boton></div></details></div></li>}
      </ol>
      <Boton variante="primary" tamano="lg" icono="circle-check" className="dlf-guardar" onClick={guardar}>Firmar y guardar</Boton>
      <p className="dlf-legal"><Icono n="fingerprint" /> Al guardar, el texto queda congelado y sellado con una huella SHA-256 que el QR del PDF permite verificar.</p>
    </section>
  </>;
}
