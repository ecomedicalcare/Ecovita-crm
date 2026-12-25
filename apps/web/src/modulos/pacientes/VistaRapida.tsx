import type { FilaPaciente, RapidoPaciente } from '@ecovita/shared';
import { BotonEnlace, Cargando, Icono, Panel, Vacio, fecha, fechaHora, money, nf } from '@/kit';
import { cn } from '@/lib/utils';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { useConsulta } from '@/lib/consulta';
import { Avatar } from './piezas';
import { enCrm, rapido, rutaCarnet, rutaHistoria } from './api';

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
const SEV: Record<string, Tono> = { anafilaxia: 'peligro', severa: 'peligro', moderada: 'aviso', leve: 'info' };
const CAJA = 'grid gap-0.5 rounded-xl bg-muted px-3 py-2.5';

function Cuerpo({ r }: { r: RapidoPaciente }) {
  const dato = (i: string, t: string, v: string | null) => (
    <li className="grid grid-cols-dato-rapido items-center gap-2 border-b border-dashed border-border py-1.5 text-xs text-muted-foreground">
      <Icono n={i} className="text-primary dark:text-primary-claro" /><span>{t}</span><b className="font-semibold wrap-anywhere text-foreground">{v || '—'}</b>
    </li>
  );
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3">
        <div className="pac-anillo pac-anillo-chico relative grid size-14 flex-none place-content-center rounded-full text-center" style={{ ['--p' as string]: r.completitud }}>
          <b className="relative text-xs font-extrabold text-foreground">{r.completitud} %</b>
        </div>
        <div className="grid gap-0.5">
          <b className="text-sm text-foreground">Expediente {r.completitud >= 80 ? 'completo' : r.completitud >= 50 ? 'a medias' : 'incompleto'}</b>
          <small className="text-xs text-muted-foreground">{r.faltan.length ? `Falta: ${r.faltan.join(', ')}` : 'Tiene todos los datos clave.'}</small>
        </div>
      </div>
      {!!r.alergias.length && (
        <div className="flex items-start gap-2.5 rounded-xl bg-destructive/9 px-3 py-2.5 text-destructive-texto" role="alert">
          <Icono n="siren" />
          <div className="flex flex-wrap gap-1">{r.alergias.map((a) => <Insignia key={a.agente} tono={SEV[a.severidad] ?? 'info'}>{a.agente} · {a.severidad}</Insignia>)}</div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <div className={CAJA}><small className="text-xs text-muted-foreground">Saldo pendiente</small><b className={cn('text-sm', r.saldo > 0 ? 'text-destructive-texto' : 'text-foreground')}>{money(r.saldo)}</b></div>
        <div className={CAJA}><small className="text-xs text-muted-foreground">Próxima cita</small><b className="text-sm text-foreground">{r.proximaCita ? fechaHora(r.proximaCita.fecha) : 'Ninguna'}</b>{r.proximaCita?.estudio && <small className="text-xs text-muted-foreground">{r.proximaCita.estudio}</small>}</div>
      </div>
      <ul className="m-0 grid list-none gap-0.5 p-0">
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
      <div className="grid grid-cols-auto-conteo gap-2">
        {CONTEOS.map(([k, t, i]) => (
          <div key={k} className={cn('grid justify-items-center gap-0.5 rounded-xl px-1 py-2', r.conteos[k] ? 'bg-marca-suave text-primary dark:text-primary-claro' : 'bg-muted text-muted-foreground')}>
            <Icono n={i} /><b className="text-base text-foreground">{nf(r.conteos[k])}</b><small className="text-2xs text-muted-foreground">{t}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export function VistaRapida({ p, onCerrar, puede }: Props) {
  const id = p?.id ?? 0;
  const { datos: r, error } = useConsulta(`/api/pacientes/${id}/rapido`, () => rapido(id), { activa: !!id, frescoMs: 30_000 });
  const ver = r && r.id === id ? r : undefined;
  const pie = p && (
    <div className="flex flex-wrap gap-2">
      <BotonEnlace variante="primary" icono="folder-open" href={`/pacientes/${p.id}`} onClick={onCerrar} data-autofocus>Abrir expediente</BotonEnlace>
      {p.hcId ? puede.hc && <BotonEnlace variante="ghost" icono="clipboard-list" href={rutaHistoria(p.id)}>Historia clínica</BotonEnlace>
        : puede.crearHc && <BotonEnlace variante="ghost" icono="clipboard-plus" href={rutaHistoria(p.id, true)}>Crear HC</BotonEnlace>}
      <BotonEnlace variante="ghost" icono="stethoscope" href={enCrm.evaluacion(p.id)} onClick={onCerrar}>Evaluación</BotonEnlace>
      {puede.citas && <BotonEnlace variante="ghost" icono="calendar-plus" href={enCrm.agendar(p.id)} onClick={onCerrar}>Agendar</BotonEnlace>}
      {puede.editar && <BotonEnlace variante="ghost" icono="pencil" href={`/pacientes/${p.id}/editar`} onClick={onCerrar}>Editar</BotonEnlace>}
      <BotonEnlace variante="ghost" icono="id-card" href={rutaCarnet(p.id)} target="_blank" rel="noopener">Carnet</BotonEnlace>
    </div>
  );
  return (
    <Panel
      abierto={!!p}
      onCerrar={onCerrar}
      antetitulo={p?.codigo ?? 'Paciente'}
      iconoAntetitulo="user-round"
      nombre={p && <span className="inline-flex items-center gap-2"><Avatar p={p} chico /> {p.nombreCompleto}</span>}
      meta={p && [p.sexo, p.edad !== null ? `${p.edad} años` : null, p.expediente ? `HC ${p.expediente}` : 'Sin historia clínica'].filter(Boolean).join(' · ')}
      pie={pie}
    >
      {ver ? <Cuerpo r={ver} /> : error ? <Vacio error icono="wifi-off" titulo={error} /> : <Cargando />}
    </Panel>
  );
}
