import { useEffect, useState } from 'react';
import { CONDICIONES_FAMILIARES, CONDICIONES_PERSONALES, HABITOS, type ExpedienteHc } from '@ecovita/shared';
import { Boton, Icono, hace, toast } from '@/kit';
import { enviar } from '../api';
import { CabezaPane, errorDe } from '../util';
import '@/kit/estilos/modulos/historia.css';

/**
 * Antecedentes: personales patológicos, quirúrgicos y hospitalizaciones, traumáticos y transfusionales, gineco-obstétricos
 * (si es mujer), hábitos y familiares con el parentesco de quien lo tiene. Un solo «Guardar» con aviso de cambios.
 */
type Val = Record<string, string | boolean>;
const desde = (r: Record<string, unknown> | null, claves: string[]): Val =>
  Object.fromEntries(claves.map((k) => [k, typeof r?.[k] === 'boolean' ? (r[k] as boolean) : r?.[k] == null ? '' : String(r[k])]));
const P_TXT = ['otras_enfermedades', 'cirugias_previas', 'hospitalizaciones', 'traumaticos', 'transfusiones', 'habitos_detalle', 'num_embarazos', 'num_partos',
  'num_cesareas', 'num_abortos', 'fecha_ultima_regla', 'metodo_anticonceptivo'];

export function TabAntecedentes({ d, hoy }: { d: ExpedienteHc; hoy: string }) {
  const ed = d.puede.editar;
  const ini = () => ({
    p: { ...desde(d.antecedentes, [...Object.keys(CONDICIONES_PERSONALES), ...Object.keys(HABITOS)]), ...desde(d.antecedentes, P_TXT) },
    f: desde(d.familiares, [...Object.keys(CONDICIONES_FAMILIARES), 'otras']),
    par: { ...(d.familiares?.parentescos ?? {}) } as Record<string, string>,
  });
  const [v, setV] = useState(ini);
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { setV(ini()); setSucio(false); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = (g: 'p' | 'f' | 'par', k: string, x: string | boolean) => { setV((a) => ({ ...a, [g]: { ...a[g], [k]: x } })); setSucio(true); };
  const F = (d.paciente.sexo ?? '').toUpperCase() === 'F';
  const tog = (g: 'p' | 'f', k: string, l: string, ico: string) => (
    <label key={k} className="hc-tog"><input type="checkbox" checked={!!v[g][k]} disabled={!ed} onChange={(e) => poner(g, k, e.target.checked)} /><span><Icono n={ico} /> {l}</span></label>
  );
  const ta = (k: string, l: string, ph: string) => (
    <div className="ck-field"><label className="ck-label">{l}</label><textarea className="ck-textarea" rows={2} placeholder={ph} readOnly={!ed} value={String(v.p[k] ?? '')} onChange={(e) => poner('p', k, e.target.value)} /></div>
  );
  const num = (k: string, l: string) => (
    <div className="ck-field"><label className="ck-label">{l}</label><input type="number" min={0} max={30} className="ck-input" readOnly={!ed} value={String(v.p[k] ?? '')} onChange={(e) => poner('p', k, e.target.value)} /></div>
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
        cta={ed && <>{sucio && <span className="hc-dirty"><Icono n="circle-dot" /> Sin guardar</span>}<Boton variante="primary" tamano="sm" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>} />
      <div className="hc-ant">
        <section className="hc-box hc-box--wide">
          <h4><Icono n="heart-pulse" /> Personales patológicos</h4>
          <div className="hc-togs">{Object.entries(CONDICIONES_PERSONALES).map(([k, [l, ic]]) => tog('p', k, l, ic))}</div>
          {ta('otras_enfermedades', 'Otras enfermedades', 'Dislipidemia, gastritis crónica, migraña…')}
        </section>
        <section className="hc-box">
          <h4><Icono n="scissors" /> Quirúrgicos y hospitalizaciones</h4>
          {ta('cirugias_previas', 'Cirugías previas', 'Procedimiento y año')}
          {ta('hospitalizaciones', 'Hospitalizaciones', 'Motivo, año, duración')}
        </section>
        <section className="hc-box">
          <h4><Icono n="bandage" /> Traumáticos y transfusionales</h4>
          {ta('traumaticos', 'Traumáticos', 'Fracturas, accidentes…')}
          {ta('transfusiones', 'Transfusiones', 'Fecha y motivo; reacciones')}
        </section>
        {F && (
          <section className="hc-box">
            <h4><Icono n="baby" /> Gineco-obstétricos</h4>
            <div className="ck-grid ck-grid--4 hc-gpca">{num('num_embarazos', 'Gestas')}{num('num_partos', 'Partos')}{num('num_cesareas', 'Cesáreas')}{num('num_abortos', 'Abortos')}</div>
            <div className="ck-grid">
              <div className="ck-field"><label className="ck-label">Fecha de última regla</label>
                <input type="date" className="ck-input" max={hoy} readOnly={!ed} value={String(v.p.fecha_ultima_regla ?? '')} onChange={(e) => poner('p', 'fecha_ultima_regla', e.target.value)} /></div>
              <div className="ck-field"><label className="ck-label">Método anticonceptivo</label>
                <input className="ck-input" maxLength={80} readOnly={!ed} value={String(v.p.metodo_anticonceptivo ?? '')} onChange={(e) => poner('p', 'metodo_anticonceptivo', e.target.value)} /></div>
            </div>
          </section>
        )}
        <section className="hc-box">
          <h4><Icono n="coffee" /> Hábitos</h4>
          <div className="hc-togs">{Object.entries(HABITOS).map(([k, [l, ic]]) => tog('p', k, l, ic))}</div>
          {ta('habitos_detalle', 'Detalle', 'Cantidad y tiempo de consumo, actividad física, dieta, sueño…')}
        </section>
        <section className="hc-box hc-box--wide">
          <h4><Icono n="users-round" /> Familiares</h4>
          <div className="hc-fams">
            {Object.entries(CONDICIONES_FAMILIARES).map(([k, [l, ic]]) => (
              <div key={k} className="hc-fam">
                {tog('f', k, l, ic)}
                {!!v.f[k] && <input className="ck-input hc-fam__q" value={v.par[k] ?? ''} placeholder="¿Quién? (madre, padre…)" maxLength={80} readOnly={!ed} onChange={(e) => poner('par', k, e.target.value)} />}
              </div>
            ))}
          </div>
          <div className="ck-field"><label className="ck-label">Otros antecedentes familiares</label>
            <textarea className="ck-textarea" rows={2} readOnly={!ed} value={String(v.f.otras ?? '')} onChange={(e) => poner('f', 'otras', e.target.value)} /></div>
        </section>
      </div>
    </>
  );
}
