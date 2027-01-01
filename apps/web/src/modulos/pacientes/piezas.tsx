import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { FilaPaciente } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { Icono, abrirMenu, money } from '@/kit';
import { cn } from '@/lib/utils';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { APAGADO, FOCO } from './clases';
import { urlArchivo } from '@/lib/archivos';
import { enCrm, rutaCarnet, rutaHistoria } from './api';

/** Piezas compartidas por la fila y la tarjeta (pacientes_lista.js: avatar, alertas, HC, progreso, menú). */
export const sexoClase = (s: string | null) => (s === 'F' ? 'f' : s === 'M' ? 'm' : 'o');
export const sexoTxt = (s: string | null) => (s === 'M' ? 'Masculino' : s === 'F' ? 'Femenino' : 'Otro');
export const sexoIco = (s: string | null) => (s === 'M' ? 'mars' : s === 'F' ? 'venus' : 'user-round');
export const tonoComp = (c: number) => (c >= 90 ? 'ok' : c >= 70 ? 'mid' : 'low');
export const edadSexo = (p: FilaPaciente) => <>{p.edad !== null ? `${p.edad} años` : 'Edad N/D'} · <Icono n={sexoIco(p.sexo)} /> {sexoTxt(p.sexo)}</>;
export const documento = (p: FilaPaciente) => (p.cedula ? p.cedula : p.pasaporte ? `Pas. ${p.pasaporte}` : '');

export interface Permisos { editar: boolean; eliminar: boolean; hc: boolean; crearHc: boolean; citas: boolean }
export interface AccionesFila {
  rapida: (p: FilaPaciente) => void;
  abrir: (p: FilaPaciente) => void;
  editar: (p: FilaPaciente) => void;
  desactivar: (p: FilaPaciente) => void;
  papelera: (p: FilaPaciente) => void;
  /** Solo el superadministrador: borrar para siempre un paciente de prueba (Carlos, 1-ene-2027). */
  borrarPrueba?: (p: FilaPaciente) => void;
}

const CARA = 'relative grid place-items-center rounded-full object-cover font-extrabold text-white';

/** Foto o iniciales; si la foto no carga, quedan las iniciales. */
export function Cara({ p }: { p: FilaPaciente }) {
  const [rota, setRota] = useState(false);
  return p.foto && !rota ? <img src={urlArchivo(p.foto) ?? undefined} alt="" loading="lazy" onError={() => setRota(true)} className={CARA} /> : <span className={CARA}>{p.iniciales || '?'}</span>;
}

/** Avatar con el color del sexo y el anillo de completitud del expediente; `chico` en la vista rápida. */
export const Avatar = ({ p, chico }: { p: FilaPaciente; chico?: boolean }) => (
  <span data-sexo={sexoClase(p.sexo)} data-cara={p.id} style={{ ['--p' as string]: p.completitud }} title={`Expediente completo al ${p.completitud} %`}
    className={cn('pac-avatar relative inline-grid flex-none place-items-center rounded-full', chico ? 'size-10 *:size-8 *:text-xs' : 'size-12 *:size-9.5 *:text-xs')}><Cara p={p} /></span>
);

export function Etiquetas({ p, mini }: { p: FilaPaciente; mini?: boolean }) {
  return (
    <>
      {p.etiquetas.map((e) => {
        const x = ETIQUETAS_PACIENTE[e];
        return x ? <span key={e} style={{ ['--c' as string]: x[2] }} title={x[0]}
          className={cn('bg-etiqueta inline-flex items-center justify-center gap-1 rounded-full text-xs font-extrabold text-white', mini ? 'size-5' : 'px-2 py-0.5')}><Icono n={x[1]} />{!mini && <span>{x[0]}</span>}</span> : null;
      })}
    </>
  );
}

export function Seguimiento({ p }: { p: FilaPaciente }) {
  const a = p.alertas;
  const t: [Tono, string, string, string][] = [];
  if (a.alergia) t.push(['peligro', 'siren', 'Alergia grave', 'Alergia grave registrada']);
  if (a.saldo > 0) t.push(['peligro', 'wallet', money(a.saldo), 'Saldo pendiente de pago']);
  if (a.estudios) t.push(['aviso', 'microscope', `${a.estudios} estudio${a.estudios === 1 ? '' : 's'}`, 'Estudios solicitados o en proceso']);
  if (a.cert) t.push(['ok', 'scroll-text', 'Certificado', 'Tiene un certificado médico vigente']);
  if (p.seguro) t.push(['neutro', 'shield-check', p.seguro, 'Seguro médico']);
  if (p.empresa) t.push(['neutro', 'building-2', p.empresa, 'Empresa']);
  if (!t.length) return <span className={APAGADO}>Sin novedades</span>;
  return <div className="flex max-w-70 flex-wrap gap-1 @4xl/ckfilas:max-w-none">{t.map(([c, i, x, tt]) => <span key={i + x} title={tt} className="max-w-full"><Insignia tono={c} icono={i}>{x}</Insignia></span>)}</div>;
}

const HC = `inline-flex items-center gap-1.5 self-start rounded-full border border-transparent px-2.5 py-1 text-xs font-extrabold no-underline transition-colors ${FOCO}`;

export function Hc({ p, puede }: { p: FilaPaciente; puede: Permisos }) {
  if (p.hcId) return <Link to={rutaHistoria(p.id)} className={cn(HC, 'border-ok/25 bg-ok/10 text-ok-texto hover:bg-ok/20')} title="Abrir historia clínica"><Icono n="clipboard-check" /> {p.expediente ?? 'Con HC'}</Link>;
  if (puede.crearHc) return <Link to={rutaHistoria(p.id, true)} className={cn(HC, 'border-dashed border-primary/40 bg-marca-suave text-primary hover:bg-primary/15 dark:text-primary-claro')} title="Crear historia clínica"><Icono n="plus" /> Crear HC</Link>;
  return <span className={cn(HC, 'bg-muted-foreground/12 text-muted-foreground')}>Sin HC</span>;
}

export const Progreso = ({ p }: { p: FilaPaciente }) => (
  <div className="h-1.5 overflow-hidden rounded-full bg-muted-foreground/15" title={p.faltan.length ? `Falta: ${p.faltan.join(', ')}` : 'Expediente completo'}>
    <i data-tono={tonoComp(p.completitud)} className="pac-progreso block h-full origin-left rounded-full" style={{ width: `${p.completitud}%` }} />
  </div>
);

export function menuPaciente(btn: HTMLElement, p: FilaPaciente, puede: Permisos, acc: AccionesFila) {
  abrirMenu(btn, [
    { txt: 'Abrir expediente', ico: 'folder-open', fn: () => acc.abrir(p) },
    { txt: 'Vista rápida', ico: 'panel-right', fn: () => acc.rapida(p) },
    puede.editar && { txt: 'Editar datos', ico: 'pencil', fn: () => acc.editar(p) },
    { txt: 'Nueva evaluación', ico: 'stethoscope', href: enCrm.evaluacion(p.id) },
    puede.citas && { txt: 'Agendar cita', ico: 'calendar-plus', href: enCrm.agendar(p.id) },
    p.hcId ? puede.hc && { txt: 'Historia clínica', ico: 'clipboard-list', href: rutaHistoria(p.id) }
      : puede.crearHc && { txt: 'Crear historia clínica', ico: 'clipboard-plus', href: rutaHistoria(p.id, true) },
    { txt: 'Carnet con QR', ico: 'id-card', href: rutaCarnet(p.id), target: '_blank' },
    puede.eliminar && '-',
    puede.eliminar && { txt: 'Desactivar', ico: 'user-x', fn: () => acc.desactivar(p) },
    puede.eliminar && { txt: 'Mover a la papelera', ico: 'trash-2', danger: true, fn: () => acc.papelera(p) },
    !!acc.borrarPrueba && { txt: 'Borrar para siempre (prueba)', ico: 'trash', danger: true, fn: () => acc.borrarPrueba?.(p) },
  ]);
}
