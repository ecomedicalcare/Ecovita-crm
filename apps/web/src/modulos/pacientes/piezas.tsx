import { useState } from 'react';
import type { FilaPaciente } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { Icono, abrirMenu, money } from '@/kit';
import { urlCrm } from '@/lib/crm';
import { enCrm, rutaCarnet } from './api';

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
}

/** Foto o iniciales; si la foto no carga, quedan las iniciales. */
export function Cara({ p }: { p: FilaPaciente }) {
  const [rota, setRota] = useState(false);
  return p.foto && !rota ? <img src={urlCrm(p.foto) ?? undefined} alt="" loading="lazy" onError={() => setRota(true)} /> : <span>{p.iniciales || '?'}</span>;
}

/** pm-av: avatar con el color del sexo y el anillo de completitud del expediente. */
export const Avatar = ({ p }: { p: FilaPaciente }) => (
  <span className={`eco-pac-av is-${sexoClase(p.sexo)}`} style={{ ['--p' as string]: p.completitud }} title={`Expediente completo al ${p.completitud}%`}><Cara p={p} /></span>
);

export function Etiquetas({ p, mini }: { p: FilaPaciente; mini?: boolean }) {
  return (
    <>
      {p.etiquetas.map((e) => {
        const x = ETIQUETAS_PACIENTE[e];
        return x ? <span key={e} className={`eco-pac-etq${mini ? ' is-mini' : ''}`} style={{ ['--c' as string]: x[2] }} title={x[0]}><Icono n={x[1]} />{!mini && <em>{x[0]}</em>}</span> : null;
      })}
    </>
  );
}

export function Seguimiento({ p }: { p: FilaPaciente }) {
  const a = p.alertas;
  const t: [string, string, string, string][] = [];
  if (a.alergia) t.push(['danger', 'siren', 'Alergia grave', 'Alergia grave registrada']);
  if (a.saldo > 0) t.push(['danger', 'wallet', money(a.saldo), 'Saldo pendiente de pago']);
  if (a.estudios) t.push(['warn', 'microscope', `${a.estudios} estudio${a.estudios === 1 ? '' : 's'}`, 'Estudios solicitados o en proceso']);
  if (a.cert) t.push(['ok', 'scroll-text', 'Certificado', 'Tiene un certificado médico vigente']);
  if (p.seguro) t.push(['', 'shield-check', p.seguro, 'Seguro médico']);
  if (p.empresa) t.push(['', 'building-2', p.empresa, 'Empresa']);
  if (!t.length) return <span className="eco-pac-muted">Sin novedades</span>;
  return <div className="eco-pac-tags">{t.map(([c, i, x, tt]) => <span key={i + x} className={`eco-pac-tag${c ? ` is-${c}` : ''}`} title={tt}><Icono n={i} /> {x}</span>)}</div>;
}

export function Hc({ p, puede }: { p: FilaPaciente; puede: Permisos }) {
  if (p.hcId) return <a href={enCrm.hc(p.id)} target="_blank" rel="noopener" className="eco-pac-hc is-ok" title="Abrir historia clínica"><Icono n="clipboard-check" /> {p.expediente ?? 'Con HC'}</a>;
  if (puede.crearHc) return <a href={enCrm.hc(p.id, true)} target="_blank" rel="noopener" className="eco-pac-hc is-new" title="Crear historia clínica"><Icono n="plus" /> Crear HC</a>;
  return <span className="eco-pac-hc is-none">Sin HC</span>;
}

export const Progreso = ({ p }: { p: FilaPaciente }) => (
  <div className={`eco-pac-prog is-${tonoComp(p.completitud)}`} title={p.faltan.length ? `Falta: ${p.faltan.join(', ')}` : 'Expediente completo'}><i style={{ width: `${p.completitud}%` }} /></div>
);

export function menuPaciente(btn: HTMLElement, p: FilaPaciente, puede: Permisos, acc: AccionesFila) {
  abrirMenu(btn, [
    { txt: 'Abrir expediente', ico: 'folder-open', fn: () => acc.abrir(p) },
    { txt: 'Vista rápida', ico: 'panel-right', fn: () => acc.rapida(p) },
    puede.editar && { txt: 'Editar datos', ico: 'pencil', fn: () => acc.editar(p) },
    { txt: 'Nueva evaluación', ico: 'stethoscope', href: enCrm.evaluacion(p.id), target: '_blank' },
    puede.citas && { txt: 'Agendar cita', ico: 'calendar-plus', href: enCrm.agendar(p.id), target: '_blank' },
    p.hcId ? puede.hc && { txt: 'Historia clínica', ico: 'clipboard-list', href: enCrm.hc(p.id), target: '_blank' }
      : puede.crearHc && { txt: 'Crear historia clínica', ico: 'clipboard-plus', href: enCrm.hc(p.id, true), target: '_blank' },
    { txt: 'Carnet con QR', ico: 'id-card', href: rutaCarnet(p.id), target: '_blank' },
    puede.eliminar && '-',
    puede.eliminar && { txt: 'Desactivar', ico: 'user-x', fn: () => acc.desactivar(p) },
    puede.eliminar && { txt: 'Mover a la papelera', ico: 'trash-2', danger: true, fn: () => acc.papelera(p) },
  ]);
}
