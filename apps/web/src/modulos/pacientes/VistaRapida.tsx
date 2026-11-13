import type { FilaPaciente, RapidoPaciente } from '@ecovita/shared';
import { Icono, Panel, Vacio, fecha, fechaHora, money, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Burbuja } from '@/marco/cuenta/Burbuja';
import { enCrm, rapido } from './api';

/**
 * Vista rápida (pmDetalle): panel lateral con la persona, su completitud (y lo que falta), alergias, saldo, próxima cita,
 * cuántos registros tiene en cada módulo y los atajos (expediente, HC, evaluación, agendar, carnet). Sale de la caché
 * si ya se abrió antes.
 */
interface Props {
  p: FilaPaciente | null;
  onCerrar: () => void;
  puede: { editar: boolean; hc: boolean; crearHc: boolean; citas: boolean };
}
const CONTEOS: [keyof RapidoPaciente['conteos'], string, string][] = [
  ['citas', 'Citas', 'calendar-days'], ['evaluaciones', 'Evaluaciones', 'stethoscope'], ['certificados', 'Certificados', 'scroll-text'],
  ['estudios', 'Estudios', 'microscope'], ['facturas', 'Facturas', 'receipt'], ['documentos', 'Documentos', 'file-signature'], ['notas', 'Notas', 'notebook-pen'],
];
const SEV: Record<string, string> = { anafilaxia: 'danger', severa: 'danger', moderada: 'warn', leve: 'info' };

function Cuerpo({ r }: { r: RapidoPaciente }) {
  const dato = (i: string, t: string, v: string | null) => (
    <li><Icono n={i} /><span>{t}</span><b>{v || '—'}</b></li>
  );
  return (
    <div className="eco-pac-rap">
      <div className="eco-pac-rap__comp">
        <div className="eco-pac-ring eco-pac-ring--sm" style={{ ['--p' as string]: r.completitud }}><b>{r.completitud}%</b></div>
        <div>
          <b>Expediente {r.completitud >= 80 ? 'completo' : r.completitud >= 50 ? 'a medias' : 'incompleto'}</b>
          <small>{r.faltan.length ? `Falta: ${r.faltan.join(', ')}` : 'Tiene todos los datos clave.'}</small>
        </div>
      </div>
      {!!r.alergias.length && (
        <div className="eco-pac-rap__alerg" role="alert">
          <Icono n="siren" />
          <div>{r.alergias.map((a) => <span key={a.agente} className={`eco-pac-tag is-${SEV[a.severidad] ?? 'info'}`}>{a.agente} · {a.severidad}</span>)}</div>
        </div>
      )}
      <div className="eco-pac-rap__kpis">
        <div className={r.saldo > 0 ? 'is-danger' : ''}><small>Saldo pendiente</small><b>{money(r.saldo)}</b></div>
        <div><small>Próxima cita</small><b>{r.proximaCita ? fechaHora(r.proximaCita.fecha) : 'Ninguna'}</b>{r.proximaCita?.estudio && <small>{r.proximaCita.estudio}</small>}</div>
      </div>
      <ul className="eco-pac-rap__datos">
        {dato('id-card', 'Cédula', r.cedula)}
        {r.pasaporte && dato('book-user', 'Pasaporte', r.pasaporte)}
        {dato('phone', 'Teléfono', r.telefono)}
        {dato('mail', 'Correo', r.email)}
        {dato('map-pin', 'Dirección', r.direccion)}
        {dato('shield-check', 'Seguro', r.seguro)}
        {dato('droplet', 'Tipo de sangre', r.tipoSangre)}
        {r.empresa && dato('building-2', 'Empresa', r.empresa)}
        {dato('calendar-plus', 'Alta', r.alta ? fecha(r.alta) : null)}
      </ul>
      <div className="eco-pac-rap__conteos">
        {CONTEOS.map(([k, t, i]) => <div key={k} className={r.conteos[k] ? '' : 'is-cero'}><Icono n={i} /><b>{nf(r.conteos[k])}</b><small>{t}</small></div>)}
      </div>
    </div>
  );
}

export function VistaRapida({ p, onCerrar, puede }: Props) {
  const id = p?.id ?? 0;
  const { datos: r, error } = useConsulta(`/api/pacientes/${id}/rapido`, () => rapido(id), { activa: !!id, frescoMs: 30_000 });
  const ver = r && r.id === id ? r : undefined;
  const pie = p && (
    <div className="eco-pac-rap__pie">
      <a className="ck-btn ck-btn--primary" href={enCrm.expediente(p.id)} target="_blank" rel="noopener" data-autofocus><Icono n="folder-open" /> Abrir expediente</a>
      {p.hcId ? puede.hc && <a className="ck-btn ck-btn--ghost" href={enCrm.hc(p.id)} target="_blank" rel="noopener"><Icono n="clipboard-list" /> Historia clínica</a>
        : puede.crearHc && <a className="ck-btn ck-btn--ghost" href={enCrm.hc(p.id, true)} target="_blank" rel="noopener"><Icono n="clipboard-plus" /> Crear HC</a>}
      <a className="ck-btn ck-btn--ghost" href={enCrm.evaluacion(p.id)} target="_blank" rel="noopener"><Icono n="stethoscope" /> Evaluación</a>
      {puede.citas && <a className="ck-btn ck-btn--ghost" href={enCrm.agendar(p.id)} target="_blank" rel="noopener"><Icono n="calendar-plus" /> Agendar</a>}
      {puede.editar && <a className="ck-btn ck-btn--ghost" href={enCrm.editar(p.id)} target="_blank" rel="noopener"><Icono n="pencil" /> Editar</a>}
      <a className="ck-btn ck-btn--ghost" href={enCrm.carnet(p.id)} target="_blank" rel="noopener"><Icono n="id-card" /> Carnet</a>
    </div>
  );
  return (
    <Panel
      abierto={!!p}
      onCerrar={onCerrar}
      antetitulo={p?.codigo ?? 'Paciente'}
      iconoAntetitulo="user-round"
      nombre={p && <span className="eco-pac-rap__nombre"><Burbuja nombre={p.nombreCompleto} foto={p.foto ?? ''} punto={false} /> {p.nombreCompleto}</span>}
      meta={p && [p.sexo, p.edad !== null ? `${p.edad} años` : null, p.expediente ? `HC ${p.expediente}` : 'Sin historia clínica'].filter(Boolean).join(' · ')}
      acento="#0d9488"
      pie={pie}
    >
      {ver ? <Cuerpo r={ver} /> : error ? <Vacio error icono="wifi-off" titulo={error} /> : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>}
    </Panel>
  );
}
