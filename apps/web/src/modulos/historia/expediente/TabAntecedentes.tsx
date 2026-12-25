import { useEffect, useState } from 'react';
import { CONDICIONES_FAMILIARES, CONDICIONES_PERSONALES, HABITOS, type ExpedienteHc } from '@ecovita/shared';
import { Boton, Icono, hace, toast } from '@/kit';
import { Campo, CampoArea } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { CAJA, TITULO_CAJA } from '../clases';
import { enviar } from '../api';
import { CabezaPane, errorDe } from '../util';

/**
 * Antecedentes: personales patológicos, quirúrgicos y hospitalizaciones, traumáticos y transfusionales, gineco-obstétricos
 * (si es mujer), hábitos y familiares con el parentesco de quien lo tiene. Un solo «Guardar» con aviso de cambios.
 */
type Val = Record<string, string | boolean>;
const desde = (r: Record<string, unknown> | null, claves: string[]): Val =>
  Object.fromEntries(claves.map((k) => [k, typeof r?.[k] === 'boolean' ? (r[k] as boolean) : r?.[k] == null ? '' : String(r[k])]));
const P_TXT = ['otras_enfermedades', 'cirugias_previas', 'hospitalizaciones', 'traumaticos', 'transfusiones', 'habitos_detalle', 'num_embarazos', 'num_partos',
  'num_cesareas', 'num_abortos', 'fecha_ultima_regla', 'metodo_anticonceptivo'];

export function TabAntecedentes({ d, hoy, onSucio }: { d: ExpedienteHc; hoy: string; onSucio?: (s: boolean) => void }) {
  const ed = d.puede.editar;
  const ini = () => ({
    p: { ...desde(d.antecedentes, [...Object.keys(CONDICIONES_PERSONALES), ...Object.keys(HABITOS)]), ...desde(d.antecedentes, P_TXT) },
    f: desde(d.familiares, [...Object.keys(CONDICIONES_FAMILIARES), 'otras']),
    par: { ...(d.familiares?.parentescos ?? {}) } as Record<string, string>,
  });
  const [v, setV] = useState(ini);
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // El expediente pregunta antes de salir con cambios sin guardar (un solo aviso para todas las pestañas)
  useEffect(() => onSucio?.(sucio), [sucio, onSucio]);
  useEffect(() => { setV(ini()); setSucio(false); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = (g: 'p' | 'f' | 'par', k: string, x: string | boolean) => { setV((a) => ({ ...a, [g]: { ...a[g], [k]: x } })); setSucio(true); };
  const F = (d.paciente.sexo ?? '').toUpperCase() === 'F';
  const tog = (g: 'p' | 'f', k: string, l: string, ico: string) => (
    <Chip key={k} icono={ico} seleccionado={!!v[g][k]} disabled={!ed} onClick={() => poner(g, k, !v[g][k])}>{l}</Chip>
  );
  const ta = (k: string, l: string, ph: string) => (
    <CampoArea etiqueta={l} rows={2} claseEntrada="min-h-16" placeholder={ph} readOnly={!ed} value={String(v.p[k] ?? '')} onChange={(e) => poner('p', k, e.target.value)} />
  );
  const num = (k: string, l: string) => (
    <Campo etiqueta={l} type="number" inputMode="numeric" min={0} max={30} claseEntrada="tabular-nums" readOnly={!ed} value={String(v.p[k] ?? '')} onChange={(e) => poner('p', k, e.target.value)} />
  );
  const guardar = async () => {
    setOcupado(true);
    try {
      const r = await enviar('guardar_antecedentes', { hc_id: d.hc.id, personales: v.p, familiares: { ...v.f, parentescos: v.par } });
      toast('ok', r.msg ?? 'Antecedentes guardados.');
      setSucio(false);
    } catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  return (
    <>
      <CabezaPane ico="history" titulo="Antecedentes"
        sub={d.antecedentes ? `Actualizados ${hace(String(d.antecedentes.updated_at ?? ''))}` : 'Aún no se han registrado: complétalos en la primera consulta.'}
        cta={ed && <>{sucio && <Insignia tono="aviso" icono="circle-dot">Sin guardar</Insignia>}<Boton variante={sucio ? 'primary' : 'soft'} tamano="sm" icono="save" ocupado={ocupado} disabled={!sucio} onClick={() => void guardar()}>Guardar</Boton></>} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className={cn(CAJA, 'md:col-span-2')}>
          <h4 className={TITULO_CAJA}><Icono n="heart-pulse" /> Personales patológicos</h4>
          <div className="flex flex-wrap gap-2">{Object.entries(CONDICIONES_PERSONALES).map(([k, [l, ic]]) => tog('p', k, l, ic))}</div>
          {ta('otras_enfermedades', 'Otras enfermedades', 'Dislipidemia, gastritis crónica, migraña…')}
        </section>
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="scissors" /> Quirúrgicos y hospitalizaciones</h4>
          {ta('cirugias_previas', 'Cirugías previas', 'Procedimiento y año')}
          {ta('hospitalizaciones', 'Hospitalizaciones', 'Motivo, año, duración')}
        </section>
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="bandage" /> Traumáticos y transfusionales</h4>
          {ta('traumaticos', 'Traumáticos', 'Fracturas, accidentes…')}
          {ta('transfusiones', 'Transfusiones', 'Fecha y motivo; reacciones')}
        </section>
        {F && (
          <section className={CAJA}>
            <h4 className={TITULO_CAJA}><Icono n="baby" /> Gineco-obstétricos</h4>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{num('num_embarazos', 'Gestas')}{num('num_partos', 'Partos')}{num('num_cesareas', 'Cesáreas')}{num('num_abortos', 'Abortos')}</div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Fecha etiqueta="Fecha de última regla" max={hoy} deshabilitado={!ed} valor={String(v.p.fecha_ultima_regla ?? '')} onCambiar={(x) => poner('p', 'fecha_ultima_regla', x)} />
              <Campo etiqueta="Método anticonceptivo" maxLength={80} readOnly={!ed} value={String(v.p.metodo_anticonceptivo ?? '')} onChange={(e) => poner('p', 'metodo_anticonceptivo', e.target.value)} />
            </div>
          </section>
        )}
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="coffee" /> Hábitos</h4>
          <div className="flex flex-wrap gap-2">{Object.entries(HABITOS).map(([k, [l, ic]]) => tog('p', k, l, ic))}</div>
          {ta('habitos_detalle', 'Detalle', 'Cantidad y tiempo de consumo, actividad física, dieta, sueño…')}
        </section>
        <section className={cn(CAJA, 'md:col-span-2')}>
          <h4 className={TITULO_CAJA}><Icono n="users-round" /> Familiares</h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(CONDICIONES_FAMILIARES).map(([k, [l, ic]]) => (
              <div key={k} className="flex min-w-0 flex-col items-start gap-2 [&>*:last-child:not(button)]:self-stretch">
                {tog('f', k, l, ic)}
                {!!v.f[k] && <Campo aria-label={`Quién tiene ${l.toLowerCase()}`} value={v.par[k] ?? ''} placeholder="¿Quién? (madre, padre…)" maxLength={80} readOnly={!ed} onChange={(e) => poner('par', k, e.target.value)} />}
              </div>
            ))}
          </div>
          <CampoArea etiqueta="Otros antecedentes familiares" rows={2} claseEntrada="min-h-16" readOnly={!ed} value={String(v.f.otras ?? '')} onChange={(e) => poner('f', 'otras', e.target.value)} />
        </section>
      </div>
    </>
  );
}
