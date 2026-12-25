import type { FilaPaciente, RapidoPaciente } from '@ecovita/shared';
import { Boton, BotonEnlace, Cargando, Icono, Panel, Vacio, fecha, fechaHora, money, nf } from '@/kit';
import { Anillo } from '@/components/ecognia/Avance';
import { Aviso, Dato } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { APAGADO } from './clases';
import { AvatarPaciente, sexoTxt } from './piezas';
import { enCrm, rapido, rutaCarnet, rutaHistoria } from './api';

/**
 * Vista rápida: panel lateral con la persona, sus alergias primero, su completitud (y lo que falta), saldo, próxima cita,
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

function Cuerpo({ r }: { r: RapidoPaciente }) {
  const dato = (i: string, t: string, v: string | null) => (
    <div className="flex min-w-0 items-center gap-2 border-b border-border py-2 text-sm last:border-b-0">
      <dt className="flex w-32 flex-none items-center gap-2 text-muted-foreground max-xs:w-28"><Icono n={i} /> {t}</dt>
      <dd className="m-0 min-w-0 flex-1 font-medium break-words text-foreground">{v || '—'}</dd>
    </div>
  );
  return (
    <div className="grid gap-6">
      {!!r.alergias.length && (
        <Aviso tono="peligro" icono="siren" titulo={r.alergias.length === 1 ? 'Alergia registrada' : 'Alergias registradas'}>
          <span className="flex flex-wrap gap-1">{r.alergias.map((a) => <Insignia key={a.agente} tono={SEV[a.severidad] ?? 'info'}>{a.agente} · {a.severidad}</Insignia>)}</span>
        </Aviso>
      )}
      <div className="flex items-center gap-4">
        <Anillo valor={r.completitud} etiqueta={`Expediente completo al ${r.completitud} %`} clase="size-14 p-1.5">
          <b className="grid place-items-center rounded-full bg-card text-xs tabular-nums" aria-hidden="true">{r.completitud} %</b>
        </Anillo>
        <div className="grid min-w-0 gap-1">
          <b className="text-sm">Expediente {r.completitud >= 80 ? 'completo' : r.completitud >= 50 ? 'a medias' : 'incompleto'}</b>
          <span className={APAGADO}>{r.faltan.length ? `Falta: ${r.faltan.join(', ')}` : 'Tiene todos los datos clave.'}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 max-xs:grid-cols-1">
        <Dato etiqueta="Saldo pendiente" valor={<span className={cn(r.saldo > 0 && 'text-destructive-texto')}>{money(r.saldo)}</span>} />
        <Dato etiqueta="Próxima cita" valor={r.proximaCita ? fechaHora(r.proximaCita.fecha) : 'Ninguna'} nota={r.proximaCita?.estudio} />
      </div>
      <dl className="m-0">
        {dato('id-card', 'Cédula', r.cedula)}
        {r.pasaporte && dato('book-user', 'Pasaporte', r.pasaporte)}
        {dato('phone', 'Teléfono', r.telefono)}
        {dato('mail', 'Correo', r.email)}
        {dato('map-pin', 'Dirección', r.direccion)}
        {dato('shield-check', 'Seguro', r.seguro)}
        {dato('droplet', 'Tipo de sangre', r.tipoSangre)}
        {r.empresa && dato('building-2', 'Empresa', r.empresa)}
        {dato('calendar-plus', 'Alta', r.alta ? fecha(r.alta) : null)}
      </dl>
      <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0 max-sm:grid-cols-3 max-xs:grid-cols-2">
        {CONTEOS.map(([k, t, i]) => (
          <li key={k} className="grid min-w-0 justify-items-center gap-1 rounded-md bg-muted p-2 text-center text-muted-foreground">
            <Icono n={i} /><b className={cn('text-base tabular-nums', r.conteos[k] ? 'text-foreground' : 'text-muted-foreground')}>{nf(r.conteos[k])}</b><span className="max-w-full text-xs break-words">{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function VistaRapida({ p, onCerrar, puede }: Props) {
  const id = p?.id ?? 0;
  const { datos: r, error, recargar } = useConsulta(`/api/pacientes/${id}/rapido`, () => rapido(id), { activa: !!id, frescoMs: 30_000 });
  const ver = r && r.id === id ? r : undefined;
  const pie = p && (
    <div className="flex flex-wrap gap-2">
      <BotonEnlace variante="primary" icono="folder-open" href={`/pacientes/${p.id}`} onClick={onCerrar} data-autofocus>Abrir expediente</BotonEnlace>
      {p.hcId ? puede.hc && <BotonEnlace icono="clipboard-list" href={rutaHistoria(p.id)}>Historia clínica</BotonEnlace>
        : puede.crearHc && <BotonEnlace icono="clipboard-plus" href={rutaHistoria(p.id, true)}>Crear historia clínica</BotonEnlace>}
      <BotonEnlace icono="stethoscope" href={enCrm.evaluacion(p.id)} onClick={onCerrar}>Evaluación</BotonEnlace>
      {puede.citas && <BotonEnlace icono="calendar-plus" href={enCrm.agendar(p.id)} onClick={onCerrar}>Agendar cita</BotonEnlace>}
      {puede.editar && <BotonEnlace icono="pencil" href={`/pacientes/${p.id}/editar`} onClick={onCerrar}>Editar</BotonEnlace>}
      <BotonEnlace icono="id-card" href={rutaCarnet(p.id)} target="_blank" rel="noopener">Carnet</BotonEnlace>
    </div>
  );
  return (
    <Panel
      abierto={!!p}
      onCerrar={onCerrar}
      antetitulo={p?.codigo ?? 'Paciente'}
      iconoAntetitulo="user-round"
      nombre={p && <span className="inline-flex min-w-0 items-center gap-2"><AvatarPaciente p={p} tamano="sm" /> <span className="min-w-0 break-words">{p.nombreCompleto}</span></span>}
      meta={p && [sexoTxt(p.sexo), p.edad !== null ? `${p.edad} años` : null, p.expediente ? `HC ${p.expediente}` : 'Sin historia clínica'].filter(Boolean).join(' · ')}
      pie={pie}
    >
      {ver ? <Cuerpo r={ver} /> : error ? <Vacio error icono="wifi-off" titulo="No se pudo cargar la vista rápida" detalle={error} extra={<Boton tamano="sm" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>} /> : <Cargando />}
    </Panel>
  );
}
