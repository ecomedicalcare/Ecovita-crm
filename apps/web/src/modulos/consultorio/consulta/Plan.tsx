import { VIAS, type MedConsulta } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, CampoArea, Fecha, Icono, Interruptor, Seleccion, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { meds, type MedCatalogo } from '../../historia/api';
import { Busca } from '../../historia/consulta/Busca';
import { alergiaDe, norm, sevI, sumarDias } from '../../historia/util';
import { ATAJO, Atajos, Buscar, DOS, type P } from './Secciones';

/** Plan de la consulta: medicamentos (Vademécum o texto libre, con aviso de alergia), indicaciones, próximo control y notas privadas. */
const CONTROLES: [number, string][] = [[7, '1 semana'], [14, '2 semanas'], [30, '1 mes'], [90, '3 meses'], [180, '6 meses']];

function Medicamentos({ f, poner, d }: P) {
  const { alergias, tratamientos } = d.expediente;
  const alergia = (m: { medicamento: string; principio_activo?: string | null }) => alergiaDe(`${m.medicamento} ${m.principio_activo ?? ''}`, alergias, d.op.opc.alerta_alergias);
  const sumar = async (m: MedConsulta) => {
    if (f.meds.some((x) => norm(x.medicamento) === norm(m.medicamento))) return toast('info', `«${m.medicamento}» ya está en la lista.`);
    const al = alergia(m);
    if (al) {
      const r = await confirmar({ title: `Alergia a ${al.agente}`, icon: 'warning', confirmButtonText: 'Indicar de todos modos', cancelButtonText: 'No indicar', confirmButtonColor: 'danger',
        text: `${sevI(al.severidad).l}${al.reaccion ? `: ${al.reaccion}` : ''}. ¿Indicar ${m.medicamento}?` });
      if (!r.isConfirmed) return;
    }
    poner('meds', (a) => [...a, { dosis: '', via: 'oral', frecuencia: '', duracion: '', indicaciones: '', ...m }]);
  };
  const cambiar = (i: number, k: keyof MedConsulta, v: string) => poner('meds', (a) => a.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const activos = tratamientos.filter((t) => t.activo && !f.meds.some((x) => norm(x.medicamento) === norm(t.medicamento)));
  return (
    <div className="grid gap-4">
      <Buscar etiqueta="Medicamentos indicados">
        <Busca<MedCatalogo> etiqueta="Medicamentos indicados" placeholder="Búscalo o escríbelo y pulsa Enter…" buscar={meds}
          vacio={(q) => <>No está en el Vademécum. Pulsa <b>Enter</b> para agregar «{q}».</>}
          pintar={(m) => (<><Icono n="pill" className="size-4" /><div className="ck-ac__t"><b>{[m.nombre_comercial, m.concentracion].filter(Boolean).join(' ')}</b><small>{[m.principio_activo, m.forma_farmaceutica].filter(Boolean).join(' · ')}</small></div>
            {m.es_controlado && <Insignia tono="aviso">Controlado</Insignia>}
            {alergia({ medicamento: m.nombre_comercial, principio_activo: m.principio_activo }) && <Insignia tono="peligro" icono="shield-alert">Alergia</Insignia>}</>)}
          elegir={(m) => void sumar({ medicamento: [m.nombre_comercial, m.concentracion].filter(Boolean).join(' '), medicamento_id: m.id, principio_activo: m.principio_activo, dosis: m.dosis_usual ?? '',
            via: m.via_usual && VIAS[m.via_usual] ? m.via_usual : 'oral', frecuencia: m.frecuencia_usual ?? '', duracion: m.duracion_usual ?? '' })}
          alEnter={(t) => void sumar({ medicamento: t })} />
      </Buscar>
      {f.meds.map((m, i) => {
        const al = alergia(m);
        return (
          <div key={`${i}-${m.medicamento}`} className="grid gap-4 rounded-md border border-border p-4">
            <div className="flex items-center gap-2"><Icono n="pill" className="size-4 text-muted-foreground" /><span className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm"><b>{m.medicamento}</b>{al && <Insignia tono="peligro" icono="shield-alert">Alergia: {al.agente}</Insignia>}</span>
              <BotonIcono icono="x" etiqueta={`Quitar ${m.medicamento}`} onClick={() => poner('meds', (a) => a.filter((_, j) => j !== i))} /></div>
            <div className={DOS}>
              <Campo etiqueta="Dosis" maxLength={60} placeholder="1 tableta" value={m.dosis ?? ''} onChange={(e) => cambiar(i, 'dosis', e.target.value)} />
              <Seleccion etiqueta="Vía" valor={m.via ?? 'oral'} onCambiar={(v) => cambiar(i, 'via', v)} opciones={Object.entries(VIAS).map(([valor, etiqueta]) => ({ valor, etiqueta }))} />
              <Campo etiqueta="Frecuencia" maxLength={60} list="hcFrecList" placeholder="cada 12 horas" value={m.frecuencia ?? ''} onChange={(e) => cambiar(i, 'frecuencia', e.target.value)} />
              <Campo etiqueta="Duración" maxLength={60} list="hcDurList" placeholder="7 días" value={m.duracion ?? ''} onChange={(e) => cambiar(i, 'duracion', e.target.value)} />
              <Campo etiqueta="Indicaciones" maxLength={1000} className="sm:col-span-2" placeholder="Opcional" value={m.indicaciones ?? ''} onChange={(e) => cambiar(i, 'indicaciones', e.target.value)} />
            </div>
          </div>
        );
      })}
      {activos.length > 0 && <Atajos titulo="Repetir de su medicación activa">
        {activos.map((t) => (
          <Boton key={t.id} tamano="sm" icono="plus" className={ATAJO} onClick={() => void sumar({ medicamento: t.medicamento, medicamento_id: t.medicamento_id ?? null, principio_activo: t.principio_activo, dosis: t.dosis, via: t.via, frecuencia: t.frecuencia, duracion: t.duracion, indicaciones: t.indicaciones })}>{t.medicamento}</Boton>
        ))}
        <span className="w-full text-xs text-muted-foreground">Ya la toma y se mantiene: repítela solo si la vas a recetar de nuevo.</span>
      </Atajos>}
    </div>
  );
}

export function Plan(p: P) {
  const { f, poner, d } = p, { opc, perm, hoy } = d.op;
  return (
    <div className="grid gap-6">
      <CampoArea etiqueta="Plan de tratamiento" rows={3} placeholder="Conducta, estudios solicitados, recomendaciones…" value={f.plan} onChange={(e) => poner('plan', e.target.value)} />
      <Medicamentos {...p} />
      <CampoArea etiqueta="Indicaciones al paciente" rows={2} claseEntrada="min-h-16" placeholder="Dieta, reposo, signos de alarma, cuándo volver…" value={f.ind} onChange={(e) => poner('ind', e.target.value)} />
      <div className="grid gap-2">
        <div className={DOS}>
          <Fecha etiqueta="Próximo control" min={hoy} valor={f.prox} onCambiar={(v) => poner('prox', v)} />
          {perm.agendar && <div className="self-end sm:pb-2"><Interruptor etiqueta="Apartar la cita al finalizar" checked={f.agendar} disabled={!f.prox} onChange={(e) => poner('agendar', e.target.checked)} /></div>}
        </div>
        <Atajos titulo="Control en">
          {CONTROLES.map(([n, t]) => { const v = sumarDias(hoy, n); return <Boton key={n} tamano="sm" className={ATAJO} presionado={f.prox === v} onClick={() => poner('prox', v)}>{t}</Boton>; })}
        </Atajos>
      </div>
      {opc.notas_privadas && <CampoArea etiqueta="Notas privadas" ayuda="Solo las ven tú y el superadministrador. No salen en el PDF." rows={2} claseEntrada="min-h-16" value={f.priv} onChange={(e) => poner('priv', e.target.value)} />}
    </div>
  );
}
