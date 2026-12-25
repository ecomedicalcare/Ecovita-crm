import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { FilaPaciente } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { Icono, abrirMenu, money, plural } from '@/kit';
import { Anillo, Barra } from '@/components/ecognia/Avance';
import { Insignia, PuntoIcono } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { urlArchivo } from '@/lib/archivos';
import { enCrm, rutaCarnet, rutaHistoria } from './api';
import { APAGADO, HC_ABIERTA, HC_CREAR, HC_SIN } from './clases';

/** Piezas que comparten la fila, la tarjeta, la vista rápida y el buscador: cara, etiquetas, historia clínica y avance. */
export const sexoClase = (s: string | null) => (s === 'F' ? 'f' : s === 'M' ? 'm' : 'o');
export const sexoTxt = (s: string | null) => (s === 'M' ? 'Masculino' : s === 'F' ? 'Femenino' : 'Otro');
export const sexoIco = (s: string | null) => (s === 'M' ? 'mars' : s === 'F' ? 'venus' : 'user-round');
export const tonoComp = (c: number): Tono => (c >= 90 ? 'ok' : c >= 70 ? 'aviso' : 'peligro');
export const documento = (p: FilaPaciente) => (p.cedula ? p.cedula : p.pasaporte ? `Pas. ${p.pasaporte}` : '');
export const EdadSexo = ({ p }: { p: FilaPaciente }) => (
  <span className={cn(APAGADO, 'inline-flex items-center gap-1 [&>svg]:size-3.5')}>
    {p.edad !== null ? `${p.edad} años` : 'Sin edad'} · <Icono n={sexoIco(p.sexo)} /> {sexoTxt(p.sexo)}
  </span>
);

export interface Permisos { editar: boolean; eliminar: boolean; hc: boolean; crearHc: boolean; citas: boolean }
export interface AccionesFila {
  rapida: (p: FilaPaciente) => void;
  abrir: (p: FilaPaciente) => void;
  editar: (p: FilaPaciente) => void;
  desactivar: (p: FilaPaciente) => void;
  papelera: (p: FilaPaciente) => void;
}

const TAMANO = { sm: 'size-10 p-0.5 text-xs', md: 'size-11 p-0.5 text-xs', lg: 'size-20 p-1 text-2xl' } as const;

/** Foto o iniciales con el color del sexo; con `valor`, el anillo dice cuánto del expediente está completo. */
export function Avatar({ sexo, iniciales, foto, valor = 100, tamano = 'md' }: {
  sexo: string | null; iniciales: string; foto?: string | null; valor?: number; tamano?: keyof typeof TAMANO;
}) {
  const [rota, setRota] = useState(false);
  const cara = 'size-full min-h-0 rounded-full border-2 border-card object-cover';
  return (
    <span className="color-sexo flex-none" data-sexo={sexoClase(sexo)}>
      <Anillo valor={valor} clase={TAMANO[tamano]}>
        {foto && !rota ? <img src={urlArchivo(foto) ?? undefined} alt="" loading="lazy" className={cara} onError={() => setRota(true)} />
          : <span className={cn(cara, 'grid place-items-center bg-linear-135 from-sexo to-sexo-2 font-extrabold text-white')} aria-hidden="true">{iniciales || '?'}</span>}
      </Anillo>
    </span>
  );
}
export const AvatarPaciente = ({ p, tamano }: { p: FilaPaciente; tamano?: keyof typeof TAMANO }) =>
  <Avatar sexo={p.sexo} iniciales={p.iniciales} foto={p.foto} valor={p.completitud} tamano={tamano} />;

export const Nuevo = () => <Insignia tono="info">Nuevo</Insignia>;

export function Etiquetas({ p, mini }: { p: FilaPaciente; mini?: boolean }) {
  return (
    <>
      {p.etiquetas.map((e) => {
        const x = ETIQUETAS_PACIENTE[e];
        if (!x) return null;
        return mini ? <PuntoIcono key={e} icono={x[1]} color={x[2]} etiqueta={x[0]} /> : <Insignia key={e} icono={x[1]} color={x[2]}>{x[0]}</Insignia>;
      })}
    </>
  );
}

export function Seguimiento({ p }: { p: FilaPaciente }) {
  const a = p.alertas;
  const t: [Tono, string, string, string][] = [];
  if (a.alergia) t.push(['peligro', 'siren', 'Alergia grave', 'Alergia grave registrada']);
  if (a.saldo > 0) t.push(['peligro', 'wallet', money(a.saldo), 'Saldo pendiente de pago']);
  if (a.estudios) t.push(['aviso', 'microscope', plural(a.estudios, 'estudio'), 'Estudios solicitados o en proceso']);
  if (a.cert) t.push(['ok', 'scroll-text', 'Certificado', 'Tiene un certificado médico vigente']);
  if (p.seguro) t.push(['neutro', 'shield-check', p.seguro, `Seguro médico: ${p.seguro}`]);
  if (p.empresa) t.push(['neutro', 'building-2', p.empresa, `Empresa: ${p.empresa}`]);
  if (!t.length) return <span className={APAGADO}>Sin novedades</span>;
  return <div className="flex max-w-full flex-wrap gap-1">{t.map(([tono, i, x, tt]) => <Insignia key={i + x} tono={tono} icono={i} title={tt}>{x}</Insignia>)}</div>;
}

export function Hc({ p, puede }: { p: FilaPaciente; puede: Permisos }) {
  if (p.hcId) return <Link to={rutaHistoria(p.id)} className={cn(HC_ABIERTA, 'hover:bg-ok/20')} title="Abrir historia clínica"><Icono n="clipboard-check" /><span className="truncate">{p.expediente ?? 'Con HC'}</span></Link>;
  if (puede.crearHc) return <Link to={rutaHistoria(p.id, true)} className={HC_CREAR} title="Crear historia clínica"><Icono n="plus" /> Crear HC</Link>;
  return <span className={HC_SIN}>Sin HC</span>;
}

/** Barra del expediente con su porcentaje al lado; al pasar, dice qué falta. */
export const Progreso = ({ p }: { p: FilaPaciente }) => (
  <span className={cn(APAGADO, 'flex w-full min-w-0 items-center gap-2')} title={p.faltan.length ? `Falta: ${p.faltan.join(', ')}` : 'Expediente completo'}>
    <Barra valor={p.completitud} tono={tonoComp(p.completitud)} clase="flex-1" />
    <span className="flex-none tabular-nums">{p.completitud} %<span className="sr-only"> completo</span></span>
  </span>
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
  ]);
}
