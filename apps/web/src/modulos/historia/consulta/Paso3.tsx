import { VIAS, type ExpedienteHc, type MedConsulta, type OpcionesHc } from '@ecovita/shared';
import { BotonIcono, CajaBusqueda, Icono, Interruptor, confirmar, toast } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { AVISO_ALERGIA, AYUDA, GOTA, GRUPO, REJILLA, TITULO_GRUPO, VACIO_CAJA } from '../clases';
import { meds, type MedCatalogo } from '../api';
import { alergiaDe, conK, norm, sevI, sumarDias } from '../util';
import { Busca } from './Busca';
import type { FormConsulta, Poner } from './estado';
import { ROJO, ROSA } from '../colores';

/**
 * Paso 3: plan, medicamentos (Vademécum o texto libre; aviso y confirmación si el paciente es alérgico; repetir la
 * medicación activa), indicaciones, próximo control (atajos 1 sem … 6 meses y apartar la cita) y notas privadas.
 */
const PROX: [number, string][] = [[7, '1 semana'], [14, '2 semanas'], [30, '1 mes'], [90, '3 meses'], [180, '6 meses']];

export function Paso3({ f, poner, d, op }: { f: FormConsulta; poner: Poner; d: ExpedienteHc; op: OpcionesHc }) {
  const alerta = op.opc.alerta_alergias;
  const act = d.tratamientos.filter((t) => t.activo);
  const agregar = async (m: MedConsulta) => {
    if (f.meds.some((x) => norm(x.medicamento) === norm(m.medicamento))) return toast('info', `«${m.medicamento}» ya está en la lista.`);
    const al = alergiaDe(`${m.medicamento} ${m.principio_activo ?? ''}`, d.alergias, alerta);
    if (al) {
      const r = await confirmar({ title: 'Alerta de alergia', icon: 'warning', confirmButtonText: 'Sí, lo indico', cancelButtonText: 'No', confirmButtonColor: ROJO,
        html: `El paciente es alérgico a <b>${esc(al.agente)}</b> (${esc(sevI(al.severidad).l.toLowerCase())}${al.reaccion ? `: ${esc(al.reaccion)}` : ''}).<br>¿Indicar <b>${esc(m.medicamento)}</b> de todos modos?` });
      if (!r.isConfirmed) return;
    }
    poner('meds', (a) => [...a, { dosis: '', via: 'oral', frecuencia: '', duracion: '', indicaciones: '', ...m }]);
  };
  const cambiar = (i: number, k: keyof MedConsulta, v: string) => poner('meds', (a) => a.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const tinte = conK(ROSA);
  return (
    <div className="flex flex-col gap-6">
      <CampoArea etiqueta="Plan de tratamiento" rows={3} maxLength={10000} contador="cerca" placeholder="Conducta, estudios solicitados, referimientos, recomendaciones…" value={f.plan} onChange={(e) => poner('plan', e.target.value)} />
      <fieldset className={GRUPO}>
        <legend className={TITULO_GRUPO}><Icono n="pill" /> Medicamentos indicados</legend>
        <CajaBusqueda>
          <Busca<MedCatalogo> etiqueta="Buscar medicamento" placeholder="Busca en el Vademécum o escribe el medicamento y pulsa Enter…" buscar={meds}
            vacio={(q) => <>No está en el Vademécum. Pulsa <b>Enter</b> para agregar «{q}».</>}
            pintar={(m) => (<>
              <span style={tinte} className={cn(GOTA, 'size-8')}><Icono n="pill" /></span>
              <div className="flex min-w-0 flex-1 flex-col"><b className="truncate">{m.nombre_comercial}{m.concentracion ? ` ${m.concentracion}` : ''}</b><small className={AYUDA}>{[m.principio_activo, m.forma_farmaceutica].filter(Boolean).join(' · ')}</small></div>
              {m.es_controlado && <Insignia tono="peligro">Controlado</Insignia>}
              {alergiaDe(`${m.nombre_comercial} ${m.principio_activo ?? ''}`, d.alergias, alerta) && <Insignia tono="peligro" icono="shield-alert">Alergia</Insignia>}
            </>)}
            elegir={(m) => void agregar({ medicamento: [m.nombre_comercial, m.concentracion].filter(Boolean).join(' '), medicamento_id: m.id, principio_activo: m.principio_activo,
              dosis: m.dosis_usual ?? '', via: m.via_usual && VIAS[m.via_usual] ? m.via_usual : 'oral', frecuencia: m.frecuencia_usual ?? '', duracion: m.duracion_usual ?? '' })}
            alEnter={(t) => void agregar({ medicamento: t })} />
        </CajaBusqueda>
        <div className="flex flex-col gap-2">
          {f.meds.length ? f.meds.map((m, i) => {
            const al = alergiaDe(`${m.medicamento} ${m.principio_activo ?? ''}`, d.alergias, alerta);
            const c = (k: 'dosis' | 'frecuencia' | 'duracion' | 'indicaciones') => ({ value: m[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => cambiar(i, k, e.target.value) });
            return (
              <div key={i} className={cn('flex flex-col gap-3 rounded-xl border p-3 animable:animate-pac-entra', al ? 'border-destructive/40 bg-destructive/5' : 'border-border bg-suave')}>
                <div className="flex min-w-0 items-center gap-3">
                  <span style={tinte} className={cn(GOTA, 'size-9')}><Icono n="pill" /></span>
                  <div className="flex min-w-0 flex-1 flex-col"><b className="text-sm wrap-anywhere">{m.medicamento}</b>{m.principio_activo && <small className={AYUDA}>{m.principio_activo}</small>}{al && <small className={AVISO_ALERGIA}><Icono n="shield-alert" /> Alérgico a {al.agente}</small>}</div>
                  <BotonIcono icono="x" tono="danger" etiqueta="Quitar" onClick={() => poner('meds', (a) => a.filter((_, j) => j !== i))} />
                </div>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  <Campo aria-label="Dosis" placeholder="Dosis" maxLength={60} {...c('dosis')} />
                  <Seleccion aria-label="Vía" valor={m.via ?? 'oral'} onCambiar={(v) => cambiar(i, 'via', v)} opciones={Object.entries(VIAS).map(([k, l]) => ({ valor: k, etiqueta: l }))} />
                  <Campo aria-label="Frecuencia" placeholder="Frecuencia" maxLength={60} list="hcFrecList" {...c('frecuencia')} />
                  <Campo aria-label="Duración" placeholder="Duración" maxLength={60} list="hcDurList" {...c('duracion')} />
                  <Campo aria-label="Indicaciones" className="col-span-full" placeholder="Indicaciones (opcional)" maxLength={1000} {...c('indicaciones')} />
                </div>
              </div>
            );
          }) : <p className={VACIO_CAJA}><Icono n="pill" /> Sin medicamentos nuevos en esta consulta.</p>}
        </div>
        {act.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn(AYUDA, 'flex items-center gap-1 [&>svg]:size-3.5')}><Icono n="repeat" /> Medicación activa (se mantiene; repítela si vas a recetarla de nuevo):</span>
            {act.map((t) => (
              <Chip key={t.id} icono="plus" title="Agregar a esta consulta"
                onClick={() => void agregar({ medicamento: t.medicamento, medicamento_id: t.medicamento_id ?? null, principio_activo: t.principio_activo, dosis: t.dosis, via: t.via, frecuencia: t.frecuencia, duracion: t.duracion, indicaciones: t.indicaciones })}>
                {t.medicamento}
              </Chip>
            ))}
          </div>
        )}
      </fieldset>
      <CampoArea etiqueta="Indicaciones al paciente" rows={2} maxLength={10000} contador="cerca" placeholder="Dieta, reposo, signos de alarma, cuándo volver…" value={f.ind} onChange={(e) => poner('ind', e.target.value)} />
      <div className={REJILLA}>
        <div className="flex min-w-0 flex-col gap-2">
          <Fecha etiqueta="Próximo control" min={op.hoy} valor={f.prox} onCambiar={(v) => poner('prox', v)} />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Atajos del próximo control">
            {PROX.map(([n, l]) => { const v = sumarDias(op.hoy, n); return <Chip key={n} seleccionado={f.prox === v} onClick={() => poner('prox', v)}>{l}</Chip>; })}
          </div>
          {op.perm.agendar && <Interruptor etiqueta="Al cerrar, apartar la cita en la Agenda" checked={f.agendar} onChange={(e) => poner('agendar', e.target.checked)} />}
        </div>
        {op.opc.notas_privadas && (
          <CampoArea etiqueta="Notas privadas del médico" rows={4} maxLength={5000} contador="cerca" claseEntrada="bg-hc-privado border-dashed"
            ayuda="Solo las verán tú y el superadministrador. No salen en el PDF." value={f.priv} onChange={(e) => poner('priv', e.target.value)} />
        )}
      </div>
    </div>
  );
}
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
