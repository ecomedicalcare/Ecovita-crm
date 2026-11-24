import { Link } from 'react-router-dom';
import { MESES, REGIMENES_ITBIS, TIPOS_CONTRIBUYENTE, obligaciones, type PerfilTributario as Perfil } from '@ecovita/shared';
import { Icono, Interruptor } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import './finanzas.css';

/**
 * Finanzas › Perfil tributario (fin-1, docs/plan-finanzas.md): tipo de contribuyente, cierre fiscal y lo que hace la
 * clínica (empleados, retenciones, anticipos, pagos al exterior, régimen de ITBIS). Con eso se ve, en vivo, qué
 * obligaciones tiene con la DGII y la TSS: las que usará el calendario fiscal. RNC y razón social vienen de Mi empresa.
 */
const PREG: [keyof Perfil, string, string][] = [
  ['fis_tiene_empleados', '¿Tiene empleados en nómina?', 'Activa IR-3, TSS e IR-13'],
  ['fis_agente_retencion', '¿Retiene impuestos a terceros?', 'P. ej. el ISR de los honorarios médicos: activa el IR-17'],
  ['fis_anticipos_isr', '¿Paga anticipos del ISR?', 'Pagos a cuenta mensuales del impuesto sobre la renta'],
  ['fis_paga_exterior', '¿Paga a proveedores del exterior?', 'Software, equipos, servicios: activa el formato 609'],
];

export function PerfilTributario() {
  const s = useSeccion('perfil_tributario');
  return (
    <MarcoSeccion s={s} titulo="Perfil tributario">{() => {
      const e = s.d!.extra as { rnc: string; razon: string }, p = s.aj as unknown as Perfil, obs = obligaciones(p), activas = obs.filter((o) => o.aplica);
      const tipo = TIPOS_CONTRIBUYENTE.find(([k]) => k === p.fis_tipo_contribuyente);
      return <>
        <section className="cfg-hero" aria-label="De un vistazo">
          <div className="cfg-hero__main"><span className="cfg-hero__logo"><Icono n="landmark" /></span>
            <div><small>Contribuyente</small><b>{e.razon || 'Sin razón social'}</b><span>RNC {e.rnc || 'sin registrar'} · {tipo?.[1]}</span></div></div>
          <div><small>Obligaciones</small><b>{activas.filter((o) => o.frecuencia === 'mensual').length} mensuales · {activas.filter((o) => o.frecuencia === 'anual').length} anuales</b><span>según este perfil</span></div>
          <div><small>Cierre fiscal</small><b>{MESES[(p.fis_mes_cierre || 12) - 1]}</b><span>fin del año fiscal</span></div>
        </section>
        <Tarjeta id="cfgFisTipo" icono="landmark" tinte="emerald" titulo="Tipo de contribuyente" desc={<>RNC y razón social se cambian en <Link to="/configuracion/empresa?s=datos">Mi empresa › Datos</Link></>}>
          <div className="cfg-fin-tipos" role="radiogroup" aria-label="Tipo de contribuyente">
            {TIPOS_CONTRIBUYENTE.map(([k, t, d]) => <button key={k} type="button" role="radio" aria-checked={p.fis_tipo_contribuyente === k}
              className={`cfg-fin-tipo${p.fis_tipo_contribuyente === k ? ' is-on' : ''}`} onClick={() => s.poner('fis_tipo_contribuyente', k)}><b>{t}</b><small>{d}</small></button>)}
          </div>
          <div className="cfg-hub-grid">
            <label className="ck-field"><span className="ck-lbl">Mes de cierre fiscal</span>
              <select className="ck-select" value={p.fis_mes_cierre} onChange={(x) => s.poner('fis_mes_cierre', Number(x.target.value))}>
                {MESES.map((m, i) => <option key={m} value={i + 1}>{m[0]!.toUpperCase() + m.slice(1)}{i === 11 ? ' (el más común)' : ''}</option>)}</select></label>
            <label className="ck-field"><span className="ck-lbl">Actividad económica (como en el RNC)</span>
              <input className="ck-input" maxLength={200} value={p.fis_actividad} placeholder="Servicios de diagnóstico por imágenes" onChange={(x) => s.poner('fis_actividad', x.target.value)} /></label>
          </div>
        </Tarjeta>
        <Tarjeta id="cfgFisOper" icono="list-checks" tinte="teal" titulo="Cómo opera la clínica" desc="Cada respuesta enciende o apaga obligaciones">
          {PREG.map(([k, t, d]) => <Fila key={k} titulo={t} desc={d}><Interruptor checked={!!p[k]} onChange={(x) => s.poner(k, x.target.checked)} aria-label={t} /></Fila>)}
          <div className="ck-field cfg-fin-reg"><span className="ck-lbl">Régimen de ITBIS</span>
            <div className="cfg-hub-chips" role="radiogroup" aria-label="Régimen de ITBIS">{REGIMENES_ITBIS.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={p.fis_itbis_regimen === k}
              className={`ck-chip${p.fis_itbis_regimen === k ? ' is-active' : ''}`} onClick={() => s.poner('fis_itbis_regimen', k)}>{t}</button>)}</div>
            <small className="cfg-hint">Los servicios de salud están exentos de ITBIS; si además vende algo gravado (p. ej. productos), elija «Mixto».</small></div>
        </Tarjeta>
        <Tarjeta id="cfgFisObl" icono="calendar-check" tinte="violet" titulo="Obligaciones que se derivan" desc="Las usará el calendario fiscal para avisar antes de cada vencimiento (ronda fin-10)">
          <ul className="cfg-fin-obl">{obs.map((o, i) => (
            <li key={o.k} className={o.aplica ? 'is-on' : ''} style={{ ['--i' as string]: i }}>
              <span className="cfg-fin-obl__k">{o.k}</span>
              <span className="cfg-fin-obl__t"><b>{o.t}</b><small>{o.d} · {o.porque}</small></span>
              <span className="cfg-fin-obl__v">{o.aplica ? <>{o.frecuencia === 'mensual' ? 'Cada mes, ' : 'Cada año, '}{o.vence}</> : 'No aplica'}</span>
            </li>))}</ul>
          <small className="cfg-hint"><Icono n="info" /> Fechas del calendario general de la DGII; si el día cae feriado o fin de semana, vence el siguiente día hábil.</small>
        </Tarjeta>
      </>;
    }}</MarcoSeccion>
  );
}
