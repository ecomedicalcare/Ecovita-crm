import { Suspense, lazy, useState } from 'react';
import { SEC_CAB } from '../../plantillas/clases';
import type { IdiomaCert, IdiomaInfoCert, TipoCert } from '@ecovita/shared';
import { Bandera, Boton, Cargando, Icono, PestanasGoo, Tarjeta, confirmar, nf, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { ROTULO, conK } from '../clases';
import { api } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { CLAVE_OPC, enviar } from '../api';
import { LISTA_TIPOS, TIPOS, dmyHm } from '../util';
import { DEFAULTS_ADMIN } from './defaults';
import { EditorPlantilla, VistaPrevia, Zonas, type PedidoPla } from './EditorPlantilla';
import { MARCADORES, esDefault, htmlSeguro, textoActual, type FilaPla } from './util';
import { ModalIdioma } from './ModalIdioma';
import { registrarIdiomas } from '../pdf/otros';
// doc-2: el diseño (motor de bloques, TipTap) se carga aparte, solo en esta página
const SeccionDiseno = lazy(() => import('./diseno/SeccionDiseno'));

/**
 * Plantillas de certificados: guía de zonas y marcadores, pestañas por idioma (con su
 * bandera) y 6 tarjetas por idioma. «Agregar idioma» crea uno nuevo (francés, portugués…) traducido con Google.
 */
const CLAVE = '/api/certificados/plantillas';
export default function PaginaPlantillas() {
  const { datos } = useConsulta(CLAVE, () => api<{ rows: FilaPla[]; idiomas: IdiomaInfoCert[] }>(CLAVE).then((d) => { registrarIdiomas(d.idiomas); return d; }), { mantener: true });
  const [modIdi, setModIdi] = useState<{ editar: IdiomaInfoCert | null } | null>(null);
  const [idi, setIdi] = useState<IdiomaCert>('es');
  const [ed, setEd] = useState<PedidoPla | null>(null);
  const [pv, setPv] = useState<{ tipo: TipoCert; idioma: IdiomaCert; texto: string } | null>(null);
  const filas = datos?.rows ?? [], idiomas = datos?.idiomas ?? [], actual = idiomas.find((x) => x.codigo === idi);
  const refrescar = () => { invalidar(CLAVE); invalidar(CLAVE_OPC); };
  const pers = (i: IdiomaCert) => LISTA_TIPOS.filter((t) => !esDefault(filas, t, i)).length;
  const restaurar = async (tipo: TipoCert) => {
    if (!(await confirmar({ title: `¿Restaurar plantilla ${TIPOS[tipo].corto}?`, html: 'Se reemplazará el texto actual con el <strong>texto por defecto del sistema</strong>.<br><small class="text-muted-foreground">Esta acción no se puede deshacer.</small>',
      confirmButtonColor: '#d97706', confirmButtonText: 'Restaurar' })).isConfirmed) return;
    const base = DEFAULTS_ADMIN[idi]?.[tipo];
    if (!base) return;
    try { await enviar('plantilla', { tipo, idioma: idi, contenido_base: base }); toast('ok', 'Restaurada'); refrescar(); }
    catch (e) { toast('error', (e as Error).message || 'No se pudo restaurar'); }
  };
  return (
    // doc-2b (Carlos, 18-dic-2026): vive en Plantillas › Certificados; el encabezado de la página lo pone Plantillas
    <div className="flex min-w-0 flex-col gap-6">
      <header className={SEC_CAB}><h2>Plantillas de certificados</h2>
        <p>El diseño de la hoja y el texto de cada tipo de certificado. Cada idioma tiene su propio diseño y un texto para cada tipo.</p></header>
      <Tarjeta como="section" clase="grid grid-cols-1 gap-6 p-6 max-sm:p-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2"><span className={ROTULO}>Cómo se arma el texto del certificado</span><Zonas ejemplo /></div>
        <div className="flex min-w-0 flex-col gap-2 border-border max-lg:border-t max-lg:border-dashed max-lg:pt-4 lg:border-l lg:border-dashed lg:pl-6"><span className={ROTULO}>Marcadores</span>
          <div className="flex flex-col gap-2 [&>small]:flex [&>small]:items-center [&>small]:gap-2 [&>small]:text-xs [&>small]:font-bold [&>small]:text-muted-foreground [&_svg]:size-3.5 [&>div]:flex [&>div]:flex-wrap [&>div]:gap-2"><small><Icono n="wand-sparkles" /> Se resuelven solos con el paciente</small>
            <div>{MARCADORES.filter((m) => m[2]).map(([m, d]) => <code key={m} className="inline-flex cursor-help items-center whitespace-nowrap rounded-full border px-2 py-1 font-mono text-xs font-bold border-info/30 bg-info/8 text-info-texto" title={d}>{m}</code>)}</div></div>
          <div className="flex flex-col gap-2 [&>small]:flex [&>small]:items-center [&>small]:gap-2 [&>small]:text-xs [&>small]:font-bold [&>small]:text-muted-foreground [&_svg]:size-3.5 [&>div]:flex [&>div]:flex-wrap [&>div]:gap-2"><small><Icono n="hand" /> El médico los completa al emitir</small>
            <div>{MARCADORES.filter((m) => !m[2]).map(([m, d]) => <code key={m} className="inline-flex cursor-help items-center whitespace-nowrap rounded-full border px-2 py-1 font-mono text-xs font-bold border-aviso/32 bg-aviso/9 text-aviso-texto" title={d}>{m}</code>)}</div></div>
        </div>
      </Tarjeta>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PestanasGoo className="min-w-0 max-w-full flex-initial" etiqueta="Idioma" activa={idi} onCambiar={(v) => setIdi(v as IdiomaCert)}
          pestanas={idiomas.map((x) => ({ valor: x.codigo, etiqueta: x.nombre, bandera: x.bandera, color: '#0284c7', contador: (x.fijo ? pers(x.codigo) : 0) || undefined }))} />
        <div className="flex flex-wrap gap-2">
          {actual && !actual.fijo && <Boton variante="ghost" tamano="sm" icono="languages" onClick={() => setModIdi({ editar: actual })}>Textos del PDF en {actual.nombre_es.toLowerCase()}</Boton>}
          <Boton variante="soft" tamano="sm" icono="plus" onClick={() => setModIdi({ editar: null })}>Agregar idioma</Boton>
        </div>
      </div>
      {actual && !actual.fijo && <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Bandera pais={actual.bandera} /> {actual.nombre_es}: {actual.certificados ? `${nf(actual.certificados)} certificado(s) emitidos en este idioma. ` : ''}Las plantillas se tradujeron al crearlo; edítalas aquí como cualquier otra.</p>}
      {actual && <div><Suspense fallback={<Cargando />}><SeccionDiseno idioma={idi} nombre={actual.nombre_es} /></Suspense></div>}
      <section className="flex flex-col gap-4">{datos && <header className="flex flex-col gap-2"><h2 className="m-0 text-base font-semibold">Texto de cada tipo</h2>
        <p className="m-0 text-sm text-muted-foreground">Lo que va en la pieza «Texto del documento». Cada tipo cambia solo su texto; el diseño de arriba es el mismo para todos.</p></header>}
      {!datos ? <Cargando /> : <div className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3" role="tabpanel">
        {LISTA_TIPOS.map((tipo) => {
          const t = TIPOS[tipo], txt = textoActual(filas, tipo, idi), def = esDefault(filas, tipo, idi), fila = filas.find((f) => f.tipo === tipo && f.idioma === idi);
          const nph = (txt.match(/\[[A-ZÁÉÍÓÚÑ_]+\]/g) ?? []).length;
          return (
            <Tarjeta como="article" key={`${idi}-${tipo}`} clase="relative flex flex-col gap-4 overflow-hidden p-6 transition before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-k hover:-translate-y-0.5 hover:shadow-md max-sm:p-4" style={conK(t.color)}>
              <header className="flex items-center gap-4"><span className="grid size-11 flex-none place-items-center rounded-lg bg-k text-white shadow-md [&>svg]:size-5"><Icono n={t.ico} /></span>
                <div className="min-w-0 flex-1"><h2 className="m-0 text-base font-extrabold">{t.corto}</h2><small className="block truncate text-xs text-muted-foreground">{t.lbl}</small></div>
                {actual?.fijo === false ? <Insignia icono="languages">{actual.nombre_es}</Insignia>
                  : <Insignia tono={def ? 'neutro' : 'info'} icono={def ? 'shield-check' : 'sparkles'}>{def ? 'Por defecto' : 'Personalizada'}</Insignia>}</header>
              <div className="scroll-oculto max-h-40 flex-1 overflow-auto rounded-lg border-l-3 border-k bg-muted px-4 py-2 font-receta text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: htmlSeguro(txt) }} />
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1 [&_svg]:size-3.5">
                {fila ? <span><Icono n="clock" /> {dmyHm(fila.fecha)}</span> : <span><Icono n="clipboard-list" /> Texto del sistema</span>}
                <span><Icono n="type" /> {nf(txt.length)} caracteres</span>
                {nph > 0 && <span><Icono n="braces" /> {nph} marcador{nph === 1 ? '' : 'es'}</span>}
              </div>
              <footer className="flex flex-wrap gap-2 border-t border-dashed border-border pt-4 max-sm:*:flex-1">
                <Boton variante="soft" tamano="sm" icono="pencil" onClick={() => setEd({ tipo, idioma: idi, texto: txt, textoEs: textoActual(filas, tipo, 'es') })}>Editar</Boton>
                <Boton variante="ghost" tamano="sm" icono="eye" onClick={() => setPv({ tipo, idioma: idi, texto: txt })}>Vista previa</Boton>
                {!def && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => void restaurar(tipo)}>Restaurar</Boton>}
              </footer>
            </Tarjeta>);
        })}
      </div>}</section>
      <EditorPlantilla p={ed} onCerrar={() => setEd(null)} onGuardado={refrescar} />
      <VistaPrevia v={pv} onCerrar={() => setPv(null)} />
      <ModalIdioma abierto={!!modIdi} editar={modIdi?.editar ?? null} existentes={idiomas.map((x) => x.codigo)} onCerrar={() => setModIdi(null)}
        onListo={(c) => { refrescar(); setIdi(c); }} />
    </div>
  );
}
