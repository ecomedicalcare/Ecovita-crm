import { Link } from 'react-router-dom';
import { MESES, REGIMENES_ITBIS, TIPOS_CONTRIBUYENTE, obligaciones, type PerfilTributario as Perfil } from '@ecovita/shared';
import { Campo, Icono, Interruptor, Rotulo, Seleccion } from '@/kit';
import { cn } from '@/lib/utils';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import { AYUDA, CAMPOS, CELDA, CELDA_PRINCIPAL, LOGO_CELDA, OPCION, OPCION_ACTIVA, OPCIONES, VISTAZO } from '../clases';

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
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="landmark" /></span>
            <div><small>Contribuyente</small><b>{e.razon || 'Sin razón social'}</b><span>RNC {e.rnc || 'sin registrar'} · {tipo?.[1]}</span></div></div>
          <div className={CELDA}><small>Obligaciones</small><b>{activas.filter((o) => o.frecuencia === 'mensual').length} mensuales · {activas.filter((o) => o.frecuencia === 'anual').length} anuales</b><span>según este perfil</span></div>
          <div className={CELDA}><small>Cierre fiscal</small><b>{MESES[(p.fis_mes_cierre || 12) - 1]}</b><span>fin del año fiscal</span></div>
        </section>
        <Tarjeta id="cfgFisTipo" icono="landmark" tinte="emerald" titulo="Tipo de contribuyente" desc={<>RNC y razón social se cambian en <Link to="/configuracion/empresa?s=datos">Mi empresa › Datos</Link></>}>
          <div className={cn(OPCIONES, 'mb-4')} role="radiogroup" aria-label="Tipo de contribuyente">
            {TIPOS_CONTRIBUYENTE.map(([k, t, d]) => <button key={k} type="button" role="radio" aria-checked={p.fis_tipo_contribuyente === k}
              className={cn(OPCION, p.fis_tipo_contribuyente === k && OPCION_ACTIVA)} onClick={() => s.poner('fis_tipo_contribuyente', k)}><b>{t}</b><small>{d}</small></button>)}
          </div>
          <div className={CAMPOS}>
            <Seleccion etiqueta="Mes de cierre fiscal" valor={String(p.fis_mes_cierre)} onCambiar={(v) => s.poner('fis_mes_cierre', Number(v))}
              opciones={MESES.map((m, i) => ({ valor: String(i + 1), etiqueta: `${m[0]!.toUpperCase() + m.slice(1)}${i === 11 ? ' (el más común)' : ''}` }))} />
            <Campo etiqueta="Actividad económica (como en el RNC)" maxLength={200} value={p.fis_actividad} placeholder="Servicios de diagnóstico por imágenes" onChange={(x) => s.poner('fis_actividad', x.target.value)} />
          </div>
        </Tarjeta>
        <Tarjeta id="cfgFisOper" icono="list-checks" tinte="teal" titulo="Cómo opera la clínica" desc="Cada respuesta enciende o apaga obligaciones">
          {PREG.map(([k, t, d]) => <Fila key={k} titulo={t} desc={d}><Interruptor checked={!!p[k]} onChange={(x) => s.poner(k, x.target.checked)} aria-label={t} /></Fila>)}
          <div className="mt-4 flex min-w-0 flex-col gap-2"><Rotulo>Régimen de ITBIS</Rotulo>
            <div className={OPCIONES} role="radiogroup" aria-label="Régimen de ITBIS">{REGIMENES_ITBIS.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={p.fis_itbis_regimen === k}
              className={cn(OPCION, p.fis_itbis_regimen === k && OPCION_ACTIVA)} onClick={() => s.poner('fis_itbis_regimen', k)}><b>{t}</b></button>)}</div>
            <small className={AYUDA}>Los servicios de salud están exentos de ITBIS; si además vende algo gravado (p. ej. productos), elija «Mixto».</small></div>
        </Tarjeta>
        <Tarjeta id="cfgFisObl" icono="calendar-check" tinte="violet" titulo="Obligaciones que se derivan" desc="Las usará el calendario fiscal para avisar antes de cada vencimiento (ronda fin-10)">
          <ul className="m-0 mb-2 grid min-w-0 list-none gap-1.5 p-0">{obs.map((o) => (
            <li key={o.k} className={cn('grid grid-cols-cfg-obligacion-movil items-center gap-3 rounded-xl px-3 py-2 sm:grid-cols-cfg-obligacion', o.aplica ? 'bg-primary/7' : 'bg-muted/60 opacity-55')}>
              <span className={cn('rounded-lg border px-1.5 py-1 text-center text-xs font-extrabold', o.aplica ? 'border-transparent bg-primary text-primary-foreground' : 'border-border bg-card')}>{o.k}</span>
              <span className="flex min-w-0 flex-col [&_b]:text-sm [&_small]:text-xs [&_small]:text-muted-foreground"><b>{o.t}</b><small>{o.d} · {o.porque}</small></span>
              <span className={cn('col-start-2 text-xs sm:col-start-auto sm:text-right', o.aplica ? 'font-bold' : 'text-muted-foreground')}>{o.aplica ? <>{o.frecuencia === 'mensual' ? 'Cada mes, ' : 'Cada año, '}{o.vence}</> : 'No aplica'}</span>
            </li>))}</ul>
          <small className={AYUDA}><Icono n="info" /> Fechas del calendario general de la DGII; si el día cae feriado o fin de semana, vence el siguiente día hábil.</small>
        </Tarjeta>
      </>;
    }}</MarcoSeccion>
  );
}
