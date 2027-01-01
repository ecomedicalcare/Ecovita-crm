import { useEffect, useState } from 'react';
import { MARCA } from '@/marco/marca';
import { useLocation } from 'react-router-dom';
import { LEGAL_VERSION, LEGAL_VIGENTE, SECCIONES_LEGAL, textoLegal, type BloqueLegal, type DatosLegales } from '@ecovita/shared';
import { Apilado, Celda, Fila, Lista, Tabla, Icono, PestanasGoo, Tarjeta } from '@/kit';
import { api } from '@/lib/api';
import { urlLogoPublico } from '@/lib/archivos';
import { telonAbrir } from '@/lib/telon';
import { conNegrita } from '../ayuda/secciones';
import { ENLACE, ICONO_ACENTO, PARTE } from '../ayuda/clases';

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
  if (b.t === 'h') return <h3 className="mt-6 mb-2 text-base text-foreground">{t(b.x)}</h3>;
  if (b.t === 'p') return <p className={`my-2 ${PARTE}`}>{t(b.x)}</p>;
  if (b.t === 'lista') return <ul className="my-2 list-disc pl-5">{b.items.map((x) => <li key={x} className={`my-2 ${PARTE}`}>{t(x)}</li>)}</ul>;
  if (b.t === 'derechos') return <div className="my-2 grid grid-cols-legal-derechos gap-2">{b.items.map(([ic, ti, de]) => <div key={ti} className="grid content-start gap-2 rounded-md bg-muted p-4"><Icono n={ic} className="size-5 text-primary dark:text-primary-claro" /><b>{ti}</b><small className="leading-snug text-muted-foreground">{de}</small></div>)}</div>;
  return (
    <Lista clase="my-2">
      <Tabla etiqueta={b.cabeza.join(', ')} cols={`repeat(${b.cabeza.length}, minmax(0, 1fr))`} cabeceras={b.cabeza} acciones={false}>
        {b.filas.map((f) => (
          <Fila key={f[0]}>
            {f.map((c, i) => <Celda key={i} etiqueta={b.cabeza[i] ?? ''}>{t(c)}</Celda>)}
          </Fila>
        ))}
      </Tabla>
    </Lista>
  );
}

export default function PaginaLegal() {
  const { hash } = useLocation();
  const [sec, setSec] = useState(() => deHash(hash)), [c, setC] = useState<Clinica>(VACIA);
  useEffect(() => setSec(deHash(hash)), [hash]);
  useEffect(() => { void telonAbrir('[data-legal-cabeza]'); api<Clinica>('/api/publico/clinica').then(setC).catch(() => undefined); }, []);
  // Pestaña de la capa de la clínica (docs/marca-ecognia.md §2): «Privacidad · Clínica»; sin clínica, Ecognia
  useEffect(() => { document.title = `Privacidad · ${c.clinica || 'Ecognia'}`; }, [c.clinica]);
  const s = SECCIONES_LEGAL.find((x) => x.id === sec) ?? SECCIONES_LEGAL[0]!;
  const logo = urlLogoPublico(c.logo);
  const cambiar = (v: string) => { setSec(v); history.replaceState(null, '', `#${v}`); };
  return (
    <div className="min-h-screen bg-background px-4 pt-4 pb-10 text-foreground sm:px-6 sm:pt-6 lg:px-8 lg:pt-8">
      <header data-legal-cabeza className="mx-auto mb-6 flex max-w-5xl flex-wrap items-center gap-4">
        {/* Capa de la clínica a la izquierda y la plataforma a la derecha (docs/marca-ecognia.md §2; Carlos, 1-ene-2027) */}
        <div className="flex w-full flex-wrap items-center gap-4 border-b border-border pb-4">
          {logo ? <img src={logo} alt="" className="max-h-13 max-w-36 object-contain" onError={(e) => { e.currentTarget.hidden = true; }} />
            : c.clinica && <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-lg bg-primary font-bold text-primary-foreground">{c.clinica.trim().charAt(0).toUpperCase()}</span>}
          <b className="min-w-0 flex-1 basis-40 wrap-anywhere">{c.clinica}</b>
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <img src={MARCA.letra} alt="" className="size-5 object-contain dark:hidden" /><img src={MARCA.letraOscuro} alt="" className="hidden size-5 object-contain dark:block" />
            Con tecnología de {MARCA.nombre}</span>
        </div>
        <div className="min-w-0 flex-1 basis-56"><h1 className="m-0 text-2xl wrap-anywhere max-sm:text-xl">Privacidad, datos y términos</h1>
          <p className="mt-2 mb-0 text-muted-foreground">Cómo {c.clinica || 'la clínica'} cuida tu información: la clínica es la responsable de tus datos y {MARCA.nombre}, la plataforma segura donde se guardan. Versión {LEGAL_VERSION}, vigente desde el {fecha(LEGAL_VIGENTE)}.</p></div>
      </header>
      <Apilado como="section" clase="mx-auto max-w-5xl">
        <PestanasGoo etiqueta="Documentos legales" activa={s.id} onCambiar={cambiar} pestanas={SECCIONES_LEGAL.map((x) => ({ valor: x.id, etiqueta: x.titulo, icono: x.icono }))} />
        <Tarjeta como="article" clase="min-w-0 gap-2 leading-relaxed" aria-labelledby="spDocT">
          <h2 id="spDocT" className="m-0 flex items-center gap-2 text-xl text-foreground max-sm:text-lg"><span className={ICONO_ACENTO}><Icono n={s.icono} /></span> {s.titulo}</h2>
          <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground [&_svg]:size-4"><Icono n="users" /> Para: {s.para}</p>
          {s.bloques.map((b, i) => <Bloque key={i} b={b} d={c} />)}
        </Tarjeta>
        <p className="m-0 text-center text-muted-foreground wrap-anywhere">¿Dudas sobre tus datos? Escribe a {c.correo ? <a className={ENLACE} href={`mailto:${c.correo}`}>{c.correo}</a> : 'la clínica'}.</p>
      </Apilado>
    </div>
  );
}
