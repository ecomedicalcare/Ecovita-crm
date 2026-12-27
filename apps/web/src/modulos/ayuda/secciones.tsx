import { Fragment, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DESCRIPCION_MODULO, NOVEDADES_AYUDA, PREGUNTAS_AYUDA } from '@ecovita/shared';
import { Boton, BotonEnlace, CampoArea, Icono, Tarjeta, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { ENLACE, ICONO_ACENTO, PARTE, REJILLA, TECLA } from './clases';
import { rutaDe, type Atajo, type ModuloCrm } from '@/marco/catalogo';

/** Piezas del Centro de ayuda: módulos, preguntas, atajos, novedades y contacto. */
export const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
export const coincide = (q: string, ...textos: string[]) => { const p = norm(q).split(/\s+/).filter(Boolean); const t = norm(textos.join(' ')); return p.every((w) => t.includes(w)); };

/** «**texto**» en negrita (texto propio del CRM, sin HTML). */
export const conNegrita = (x: string): ReactNode => x.split('**').map((s, i) => (i % 2 ? <b key={i}>{s}</b> : <Fragment key={i}>{s}</Fragment>));

export function Modulos({ mods, q }: { mods: ModuloCrm[]; q: string }) {
  const vis = mods.filter((m) => !q || coincide(q, m.l, DESCRIPCION_MODULO[m.k] ?? '', m.kw ?? ''));
  if (!vis.length) return null;
  return (
    <ul className={REJILLA}>
      {vis.map((m) => (
        <li key={m.k}><Tarjeta libre como="div" clase="h-full transition duration-200 hover:-translate-y-0.5 hover:shadow-md has-focus-visible:-translate-y-0.5 motion-reduce:transition-none">
          <Link className="flex h-full min-h-12 items-start gap-2 p-4 text-foreground no-underline" to={rutaDe(m)}>
            <span className={ICONO_ACENTO}><Icono n={m.i} /></span>
            <span className={PARTE}><b className="block">{m.l}</b><small className="block leading-snug text-muted-foreground">{DESCRIPCION_MODULO[m.k] ?? m.g}</small></span>
          </Link>
        </Tarjeta></li>
      ))}
    </ul>
  );
}

export function Preguntas({ q }: { q: string }) {
  const vis = PREGUNTAS_AYUDA.filter(([p, r]) => !q || coincide(q, p, r));
  if (!vis.length) return null;
  return (
    <Tarjeta libre clase="divide-y divide-border py-1">
      {vis.map(([p, r, ic], i) => (
        <details key={p} className="group" open={!!q || i === 0}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 p-4 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
            <span className="inline-grid flex-none text-primary dark:text-primary-claro [&_svg]:size-4"><Icono n={ic} /></span><span className={`flex-1 ${PARTE}`}>{p}</span>
            <Icono n="chevron-down" className="size-4 flex-none text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <p className={`m-0 pr-4 pb-4 pl-11 leading-relaxed text-muted-foreground ${PARTE}`}>{conNegrita(r)}</p>
        </details>
      ))}
    </Tarjeta>
  );
}

const esMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export function Atajos({ atajos, q }: { atajos: Atajo[]; q: string }) {
  const ctrl = esMac ? '⌘' : 'Ctrl';
  const fijos: [string[], string][] = [
    [[ctrl, 'K'], 'Buscar un módulo o una acción desde cualquier pantalla'], [['/'], 'Ir al buscador de la página'],
    [['↑', '↓'], 'Moverse entre resultados u opciones'], [['Enter'], 'Abrir el resultado o la opción marcada'],
    [['Esc'], 'Cerrar el buscador, un menú o una ventana'], [['←', '→'], 'Cambiar de pestaña cuando la barra tiene el foco'],
    [['['], 'Colapsar o expandir el menú lateral'], [['?'], 'Ver todos los atajos'],
  ];
  const filas = [...fijos, ...atajos.map((a): [string[], string] => [['G', a.k], `Abrir ${a.l}`])].filter(([t, x]) => !q || coincide(q, t.join(' '), x, 'atajo tecla'));
  if (!filas.length) return null;
  return (
    <Tarjeta libre clase="px-4 py-2">
      <dl className="m-0 grid grid-cols-ayuda-atajos gap-x-6">
        {filas.map(([t, x]) => <div key={t.join('+') + x} className="flex min-w-0 items-center gap-3 border-b border-border py-2">
          <dt className="flex flex-none flex-wrap gap-1">{t.map((k) => <kbd key={k} className={TECLA}>{k}</kbd>)}</dt><dd className={`m-0 text-foreground ${PARTE}`}>{x}</dd></div>)}
      </dl>
    </Tarjeta>
  );
}

export function Novedades() {
  return (
    <ol className="m-0 grid list-none gap-2 p-0">
      {NOVEDADES_AYUDA.map(([v, f, ic, items], i) => (
        <li key={v}><Tarjeta libre como="article" clase="flex gap-3 p-4">
          <span className={ICONO_ACENTO}><Icono n={ic} /></span>
          <div className="min-w-0"><h3 className="m-0 flex flex-wrap items-center gap-2 text-base">{v} {i === 0 && <Insignia tono="info">Lo último</Insignia>}</h3><small className="text-muted-foreground">{f}</small>
            <ul className="mt-2 mb-0 list-disc pl-4 leading-normal text-foreground">{items.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </Tarjeta></li>
      ))}
    </ol>
  );
}

export interface Clinica { clinica: string; correo: string; telefono: string; whatsapp: string; direccion: string }
export function Contacto({ c, admin }: { c: Clinica | undefined; admin: boolean }) {
  const [txt, setTxt] = useState('');
  const tecnico = () => `\n\n— Datos técnicos —\nPantalla: ${location.pathname}\nNavegador: ${navigator.userAgent}\nPantalla: ${screen.width}×${screen.height}\nFecha: ${new Date().toLocaleString('es-DO')}`;
  const reporte = () => `${txt.trim()}${tecnico()}`;
  const copiar = async () => { try { await navigator.clipboard.writeText(reporte()); toast('ok', 'Reporte copiado.'); } catch { toast('error', 'No se pudo copiar.'); } };
  const tel = (c?.telefono ?? '').replace(/[^0-9+]/g, ''), wa = (c?.whatsapp ?? '').replace(/\D/g, '');
  const fila = 'flex min-w-0 items-start gap-2 [&>:last-child]:min-w-0 [&>:last-child]:wrap-anywhere [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';
  const titulo = 'm-0 flex items-center gap-2 text-base wrap-anywhere [&_svg]:size-4';
  return (
    <div className="grid grid-cols-ayuda-contacto gap-4">
      <Tarjeta>
        <h3 className={titulo}><Icono n="building-2" /> {c?.clinica ?? 'La clínica'}</h3>
        <ul className="m-0 grid list-none gap-2 p-0">
          {c?.telefono && <li className={fila}><Icono n="phone" /><a className={ENLACE} href={`tel:${tel}`}>{c.telefono}</a></li>}
          {wa && <li className={fila}><Icono n="message-circle" /><a className={ENLACE} href={`https://wa.me/${wa}`} target="_blank" rel="noopener">{c?.whatsapp}</a></li>}
          {c?.correo && <li className={fila}><Icono n="mail" /><a className={ENLACE} href={`mailto:${c.correo}`}>{c.correo}</a></li>}
          {c?.direccion && <li className={fila}><Icono n="map-pin" /><span>{c.direccion}</span></li>}
          {c && !c.telefono && !c.correo && !wa && <li className={`${fila} text-muted-foreground`}><Icono n="info" /><span>Los datos de contacto se completan en {admin ? <Link className={ENLACE} to="/configuracion">Configuraciones</Link> : 'Configuraciones'} › Mi empresa.</span></li>}
        </ul>
        <p className="m-0 text-sm text-muted-foreground">Para accesos, permisos o cuentas bloqueadas, habla con un administrador del sistema.</p>
      </Tarjeta>
      <Tarjeta>
        <h3 className={titulo}><Icono n="bug" /> Reportar un problema</h3>
        <CampoArea etiqueta="Qué pasó" ayuda="Se agregan solos los datos técnicos (pantalla, navegador y fecha). No incluyas datos de pacientes." rows={4} maxLength={1500}
          value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Ej.: al guardar una cita en la Agenda sale «Error de conexión»…" contador="cerca" />
        <div className="flex flex-wrap justify-end gap-2">
          <Boton variante="ghost" tamano="sm" icono="copy" disabled={!txt.trim()} onClick={() => void copiar()}>Copiar reporte</Boton>
          {c?.correo && <BotonEnlace variante="primary" tamano="sm" icono="send" href={txt.trim() ? `mailto:${c.correo}?subject=${encodeURIComponent('Reporte de un problema en Ecognia')}&body=${encodeURIComponent(reporte())}` : undefined}>Enviar por correo</BotonEnlace>}
        </div>
      </Tarjeta>
    </div>
  );
}
