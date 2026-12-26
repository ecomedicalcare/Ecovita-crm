import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { esSuperAdmin, tienePermiso } from '@ecovita/shared';
import { Apilado, Buscador, CabeceraPagina, Icono, Pagina, PestanasGoo, Tarjeta } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { useAuth } from '@/auth/AuthContext';
import { MODULOS_MENU, atajosDe, puedeVer } from '@/marco/catalogo';
import { Atajos, Contacto, Modulos, Novedades, Preguntas, type Clinica } from './secciones';
import { ENLACE, SUBTITULO } from './clases';

/**
 * Centro de ayuda (ayuda.php del CRM, sl-1 de docs/plan-soporte-legal.md). Ya no abre el CRM viejo.
 * · Pestañas: Inicio (tus módulos) · Preguntas · Atajos · Novedades · Contacto; el pie llega con #faq, #atajos…
 * · El buscador (tecla «/») busca en todo a la vez: módulos, preguntas y atajos.
 * · Los módulos y los atajos salen del menú y del registro reales, filtrados por los permisos de cada quien.
 */
const PESTANAS = [
  { valor: 'inicio', etiqueta: 'Inicio', icono: 'layout-grid' }, { valor: 'faq', etiqueta: 'Preguntas', icono: 'message-circle-question' },
  { valor: 'atajos', etiqueta: 'Atajos', icono: 'keyboard' }, { valor: 'novedades', etiqueta: 'Novedades', icono: 'sparkles' },
  { valor: 'contacto', etiqueta: 'Contacto', icono: 'headset' },
];
const deHash = (h: string) => (PESTANAS.some((p) => p.valor === h.slice(1)) ? h.slice(1) : 'inicio');

export function PaginaAyuda() {
  const { usuario } = useAuth();
  const { hash } = useLocation();
  const [tab, setTab] = useState(() => deHash(hash)), [q, setQ] = useState('');
  useEffect(() => setTab(deHash(hash)), [hash]);
  const acceso = useMemo(() => ({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const mods = useMemo(() => MODULOS_MENU.filter((m) => m.u && !m.soon && !['ayuda', 'privacidad'].includes(m.k) && puedeVer(m, acceso)), [acceso]);
  const atajos = useMemo(() => atajosDe(acceso), [acceso]);
  const { datos: clinica } = useConsulta('/api/publico/clinica', () => api<Clinica>('/api/publico/clinica'));
  const admin = esSuperAdmin(usuario?.rol) || tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_configurar_sistema');
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === '/' && !(e.target as HTMLElement).closest('input, textarea, [contenteditable]')) { e.preventDefault(); document.getElementById('spBuscar')?.focus(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  const nombre = (usuario?.nombreCompleto ?? '').trim().split(/\s+/)[0] || 'de nuevo';
  const cambiar = (v: string) => { setTab(v); history.replaceState(null, '', `#${v}`); };

  return (
    <Pagina>
      {/* S8 (HOM-004): encabezado del kit (como Pacientes) y el buscador como barra de filtros */}
      <CabeceraPagina icono="life-buoy" titulo="Ayuda" sub={`Hola, ${nombre}. Busca un módulo, una respuesta o un atajo; si no aparece, escríbenos desde Contacto.`} />
      {/* Secciones siempre visibles bajo el encabezado y antes del buscador; al escribir solo cambia el contenido (app-7 P1) */}
      <PestanasGoo etiqueta="Secciones de la ayuda" activa={tab} onCambiar={cambiar} pestanas={PESTANAS} />
      <Tarjeta libre clase="p-2">
        <Buscador id="spBuscar" valor={q} onCambiar={setQ} placeholder="Ej.: contraseña, papelera, QR, atajos…" etiqueta="Buscar en la ayuda" tecla="/" />
      </Tarjeta>

      {q.trim() ? <Resultados q={q.trim()} mods={mods} atajos={atajos} /> : <>
        {tab === 'inicio' && <section aria-label="Tus módulos" className="grid gap-2"><h2 className={SUBTITULO}>Tus módulos</h2><Modulos mods={mods} q="" /></section>}
        {tab === 'faq' && <Preguntas q="" />}
        {tab === 'atajos' && <Atajos atajos={atajos} q="" />}
        {tab === 'novedades' && <Novedades />}
        {tab === 'contacto' && <Contacto c={clinica} admin={admin} />}
      </>}
    </Pagina>
  );
}

function Resultados({ q, mods, atajos }: { q: string; mods: ReturnType<typeof MODULOS_MENU.filter>; atajos: ReturnType<typeof atajosDe> }) {
  const m = <Modulos mods={mods} q={q} />, f = <Preguntas q={q} />, a = <Atajos atajos={atajos} q={q} />;
  return (
    <Apilado aria-live="polite">
      <h2 className={SUBTITULO}>Resultados para «{q}»</h2>
      <div className="peer grid gap-6 empty:hidden">{m}{f}{a}</div>
      {/* Sin coincidencias en ninguna sección: el contenedor queda vacío y aparece el aviso (BTN-7, 26-dic-2026) */}
      <p className="m-0 hidden text-sm font-semibold text-foreground peer-empty:block">Sin resultados para «{q}».</p>
      <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted-foreground [&_svg]:size-4"><Icono n="info" /> ¿No encuentras lo que buscas? Escríbenos desde <a className={ENLACE} href="#contacto">Contacto</a>.</p>
    </Apilado>
  );
}

export default PaginaAyuda;
