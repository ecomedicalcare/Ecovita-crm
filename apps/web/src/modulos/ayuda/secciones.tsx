import { Fragment, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DESCRIPCION_MODULO, NOVEDADES_AYUDA, PREGUNTAS_AYUDA } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, toast } from '@/kit';
import { rutaDe, type Atajo, type ModuloCrm } from '@/marco/catalogo';

/** Piezas del Centro de ayuda (ayuda.php): módulos, preguntas, atajos, novedades y contacto. */
export const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
export const coincide = (q: string, ...textos: string[]) => { const p = norm(q).split(/\s+/).filter(Boolean); const t = norm(textos.join(' ')); return p.every((w) => t.includes(w)); };

/** «**texto**» en negrita (texto propio del CRM, sin HTML). */
export const conNegrita = (x: string): ReactNode => x.split('**').map((s, i) => (i % 2 ? <b key={i}>{s}</b> : <Fragment key={i}>{s}</Fragment>));

export function Modulos({ mods, q }: { mods: ModuloCrm[]; q: string }) {
  const vis = mods.filter((m) => !q || coincide(q, m.l, DESCRIPCION_MODULO[m.k] ?? '', m.kw ?? ''));
  if (!vis.length) return null;
  return (
    <ul className="sp-mods">
      {vis.map((m) => (
        <li key={m.k}><Link className="ck-card sp-mod" to={rutaDe(m)}>
          <span className="sp-mod__ico"><Icono n={m.i} /></span>
          <span><b>{m.l}</b><small>{DESCRIPCION_MODULO[m.k] ?? m.g}</small></span>
        </Link></li>
      ))}
    </ul>
  );
}

export function Preguntas({ q }: { q: string }) {
  const vis = PREGUNTAS_AYUDA.filter(([p, r]) => !q || coincide(q, p, r));
  if (!vis.length) return null;
  return (
    <div className="ck-card sp-faq">
      {vis.map(([p, r, ic], i) => (
        <details key={p} className="sp-faq__it" open={!!q || i === 0}>
          <summary><span className="sp-faq__ico"><Icono n={ic} /></span><span>{p}</span><Icono n="chevron-down" /></summary>
          <p className="sp-faq__a">{conNegrita(r)}</p>
        </details>
      ))}
    </div>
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
    <dl className="ck-card sp-keys">
      {filas.map(([t, x]) => <div key={t.join('+') + x} className="sp-key"><dt>{t.map((k) => <kbd key={k}>{k}</kbd>)}</dt><dd>{x}</dd></div>)}
    </dl>
  );
}

export function Novedades() {
  return (
    <ol className="sp-nov">
      {NOVEDADES_AYUDA.map(([v, f, ic, items], i) => (
        <li key={v} className="ck-card sp-nov__it">
          <span className="sp-nov__ico"><Icono n={ic} /></span>
          <div><h3>{v} {i === 0 && <span className="ck-tag">Lo último</span>}</h3><small>{f}</small>
            <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </li>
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
  return (
    <div className="sp-contact">
      <div className="ck-card sp-contact__card">
        <h3><Icono n="building-2" /> {c?.clinica ?? 'La clínica'}</h3>
        <ul className="sp-contact__list">
          {c?.telefono && <li><Icono n="phone" /><a href={`tel:${tel}`}>{c.telefono}</a></li>}
          {wa && <li><Icono n="message-circle" /><a href={`https://wa.me/${wa}`} target="_blank" rel="noopener">{c?.whatsapp}</a></li>}
          {c?.correo && <li><Icono n="mail" /><a href={`mailto:${c.correo}`}>{c.correo}</a></li>}
          {c?.direccion && <li><Icono n="map-pin" /><span>{c.direccion}</span></li>}
          {c && !c.telefono && !c.correo && !wa && <li className="ck-muted"><Icono n="info" /><span>Los datos de contacto se completan en {admin ? <Link to="/configuracion">Configuraciones</Link> : 'Configuraciones'} › Mi empresa.</span></li>}
        </ul>
        <p className="sp-contact__hint">Para accesos, permisos o cuentas bloqueadas, habla con un administrador del sistema.</p>
      </div>
      <div className="ck-card sp-contact__card">
        <h3><Icono n="bug" /> Reportar un problema</h3>
        <p>Describe qué pasó. Se agregan solos los datos técnicos (pantalla, navegador y fecha). <b>No incluyas datos de pacientes.</b></p>
        <textarea className="ck-input" rows={4} maxLength={1500} value={txt} onChange={(e) => setTxt(e.target.value)} aria-label="Qué pasó"
          placeholder="Ej.: al guardar una cita en la Agenda sale «Error de conexión»…" />
        <div className="sp-contact__acts">
          <Boton variante="ghost" tamano="sm" icono="copy" disabled={!txt.trim()} onClick={() => void copiar()}>Copiar reporte</Boton>
          {c?.correo && <BotonEnlace variante="primary" tamano="sm" icono="send" href={txt.trim() ? `mailto:${c.correo}?subject=${encodeURIComponent('Reporte de un problema en Ecognia')}&body=${encodeURIComponent(reporte())}` : undefined}>Enviar por correo</BotonEnlace>}
        </div>
      </div>
    </div>
  );
}
