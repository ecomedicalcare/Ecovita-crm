import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LEGAL_VERSION, LEGAL_VIGENTE, SECCIONES_LEGAL, textoLegal, type BloqueLegal, type DatosLegales } from '@ecovita/shared';
import { Celda, Filas, Icono, PestanasGoo } from '@/kit';
import { api } from '@/lib/api';
import { urlLogoPublico } from '@/lib/archivos';
import { telonAbrir } from '@/lib/telon';
import { conNegrita } from '../ayuda/secciones';
import '@/kit/estilos/modulos/soporte.css';

/**
 * Centro legal público (privacidad.php del CRM, sl-3 de docs/plan-soporte-legal.md): aviso de privacidad, protección de
 * datos y derechos, términos de uso, cookies y citas en línea. Sin sesión, para pacientes y usuarios; el pie, los
 * correos y los QR enlazan aquí (/privacidad#datos, /legal#cookies…). Versión y vigencia visibles (packages/shared/legal.ts).
 */
interface Clinica extends DatosLegales { logo: string }
const VACIA: Clinica = { clinica: '', rnc: '', correo: '', telefono: '', direccion: '', logo: '' };
const deHash = (h: string) => (SECCIONES_LEGAL.some((s) => s.id === h.slice(1)) ? h.slice(1) : SECCIONES_LEGAL[0]!.id);
const fecha = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' });

function Bloque({ b, d }: { b: BloqueLegal; d: DatosLegales }) {
  const t = (x: string) => conNegrita(textoLegal(x, d));
  if (b.t === 'h') return <h3>{t(b.x)}</h3>;
  if (b.t === 'p') return <p>{t(b.x)}</p>;
  if (b.t === 'lista') return <ul className="sp-doc__lista">{b.items.map((x) => <li key={x}>{t(x)}</li>)}</ul>;
  if (b.t === 'derechos') return <div className="sp-derechos my-2 grid gap-2">{b.items.map(([ic, ti, de]) => <div key={ti} className="grid content-start gap-2 rounded-md bg-muted p-4"><Icono n={ic} /><b>{ti}</b><small>{de}</small></div>)}</div>;
  return (
    <div className="ck-lista my-2">
      <Filas etiqueta={b.cabeza.join(', ')} cols={`repeat(${b.cabeza.length}, minmax(0, 1fr))`} cabeceras={b.cabeza} acciones={false}>
        {b.filas.map((f) => (
          <div key={f[0]} role="row" className="ck-fila">
            {f.map((c, i) => <Celda key={i} etiqueta={b.cabeza[i] ?? ''}>{t(c)}</Celda>)}
          </div>
        ))}
      </Filas>
    </div>
  );
}

export default function PaginaLegal() {
  const { hash } = useLocation();
  const [sec, setSec] = useState(() => deHash(hash)), [c, setC] = useState<Clinica>(VACIA);
  useEffect(() => setSec(deHash(hash)), [hash]);
  useEffect(() => { document.title = 'Privacidad y términos'; void telonAbrir('.sp-legal__head'); api<Clinica>('/api/publico/clinica').then(setC).catch(() => undefined); }, []);
  const s = SECCIONES_LEGAL.find((x) => x.id === sec) ?? SECCIONES_LEGAL[0]!;
  const logo = urlLogoPublico(c.logo);
  const cambiar = (v: string) => { setSec(v); history.replaceState(null, '', `#${v}`); };
  return (
    <div className="sp-legal">
      <header className="sp-legal__head">
        {logo && <img src={logo} alt="" className="sp-legal__logo" onError={(e) => { e.currentTarget.hidden = true; }} />}
        <div><h1>Privacidad, datos y términos</h1>
          <p>Cómo {c.clinica || 'la clínica'} cuida la información de pacientes y usuarios. Versión {LEGAL_VERSION}, vigente desde el {fecha(LEGAL_VIGENTE)}.</p></div>
      </header>
      <main className="ck-apilado sp-legal__main">
        <PestanasGoo className="sp-tabs" etiqueta="Documentos legales" activa={s.id} onCambiar={cambiar} pestanas={SECCIONES_LEGAL.map((x) => ({ valor: x.id, etiqueta: x.titulo, icono: x.icono }))} />
        <article className="ck-card sp-doc p-6 max-sm:p-4" aria-labelledby="spDocT">
          <h2 id="spDocT"><Icono n={s.icono} /> {s.titulo}</h2>
          <p className="sp-doc__para"><Icono n="users" /> Para: {s.para}</p>
          {s.bloques.map((b, i) => <Bloque key={i} b={b} d={c} />)}
        </article>
        <p className="sp-legal__pie ck-muted">¿Dudas sobre tus datos? Escribe a {c.correo ? <a href={`mailto:${c.correo}`}>{c.correo}</a> : 'la clínica'}. <Link to="/">Ir a Ecognia</Link></p>
      </main>
    </div>
  );
}
