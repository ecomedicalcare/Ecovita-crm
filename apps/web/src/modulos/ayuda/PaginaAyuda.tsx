import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { esSuperAdmin, tienePermiso } from '@ecovita/shared';
import { Icono, PestanasGoo } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { useAuth } from '@/auth/AuthContext';
import { MODULOS_MENU, atajosDe, puedeVer } from '@/marco/catalogo';
import { Atajos, Contacto, Modulos, Novedades, Preguntas, type Clinica } from './secciones';
import '@/kit/estilos/modulos/soporte.css';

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
    <div className="ck-page sp-page ck-apilado">
      {/* S8 (HOM-004): encabezado del kit (como Pacientes) y el buscador como barra de filtros */}
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="life-buoy" /></span> Ayuda</h1>
          <p className="ck-sub">Hola, {nombre}. Busca un módulo, una respuesta o un atajo; si no aparece, escríbenos desde Contacto.</p>
        </div>
      </header>
      {/* Secciones siempre visibles bajo el encabezado y antes del buscador; al escribir solo cambia el contenido (app-7 P1) */}
      <PestanasGoo className="sp-tabs" etiqueta="Secciones de la ayuda" activa={tab} onCambiar={cambiar} pestanas={PESTANAS} />
      <div className="ck-card p-2.5">
        <div className="ck-search"><Icono n="search" />
          <input id="spBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej.: contraseña, papelera, QR, atajos…" aria-label="Buscar en la ayuda" autoComplete="off" />
          <span className="ck-kbd">/</span></div>
      </div>

      {q.trim() ? <Resultados q={q.trim()} mods={mods} atajos={atajos} /> : <>
        {tab === 'inicio' && <section aria-label="Tus módulos"><h2 className="sp-h2">Tus módulos</h2><Modulos mods={mods} q="" /></section>}
        {tab === 'faq' && <Preguntas q="" />}
        {tab === 'atajos' && <Atajos atajos={atajos} q="" />}
        {tab === 'novedades' && <Novedades />}
        {tab === 'contacto' && <Contacto c={clinica} admin={admin} />}
      </>}
    </div>
  );
}

function Resultados({ q, mods, atajos }: { q: string; mods: ReturnType<typeof MODULOS_MENU.filter>; atajos: ReturnType<typeof atajosDe> }) {
  const m = <Modulos mods={mods} q={q} />, f = <Preguntas q={q} />, a = <Atajos atajos={atajos} q={q} />;
  return (
    <div className="ck-apilado" aria-live="polite">
      <h2 className="sp-h2">Resultados para «{q}»</h2>
      {m}{f}{a}
      <p className="sp-vacio ck-muted"><Icono n="info" /> ¿No encuentras lo que buscas? Escríbenos desde <a href="#contacto">Contacto</a>.</p>
    </div>
  );
}

export default PaginaAyuda;
