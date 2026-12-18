import { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import type { IdiomaCert, IdiomaInfoCert, TipoCert } from '@ecovita/shared';
import { Bandera, Boton, BotonEnlace, Icono, PestanasGoo, confirmar, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { CLAVE_OPC, enviar } from '../api';
import { LISTA_TIPOS, TIPOS, dmyHm } from '../util';
import { DEFAULTS_ADMIN } from './defaults';
import { EditorPlantilla, VistaPrevia, Zonas, type PedidoPla } from './EditorPlantilla';
import { MARCADORES, esDefault, htmlSeguro, textoActual, type FilaPla } from './util';
import { ModalIdioma } from './ModalIdioma';
import { registrarIdiomas } from '../pdf/otros';
import '../certificados.css';
// doc-2: el diseño (motor de bloques, TipTap) se carga aparte, solo en esta página
const SeccionDiseno = lazy(() => import('./diseno/SeccionDiseno'));
import './plantillas.css';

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
    if (!(await confirmar({ title: `¿Restaurar plantilla ${TIPOS[tipo].corto}?`, html: 'Se reemplazará el texto actual con el <strong>texto por defecto del sistema</strong>.<br><small class="ck-muted">Esta acción no se puede deshacer.</small>',
      confirmButtonColor: '#d97706', confirmButtonText: 'Restaurar' })).isConfirmed) return;
    const base = DEFAULTS_ADMIN[idi]?.[tipo];
    if (!base) return;
    try { await enviar('plantilla', { tipo, idioma: idi, contenido_base: base }); toast('ok', 'Restaurada'); refrescar(); }
    catch (e) { toast('error', (e as Error).message || 'No se pudo restaurar'); }
  };
  return (
    <div className="ck-page ck-apilado cx-page cxp-page">
      <nav className="cx-crumb" aria-label="Ruta"><Link to="/certificados"><Icono n="scroll-text" /> Certificados</Link><Icono n="chevron-right" /><span>Plantillas</span></nav>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="layout-template" /></span> Plantillas de certificados</h1>
          <p className="ck-sub">El diseño de la hoja y el texto de cada tipo de certificado. Cada idioma tiene su propio diseño y su juego de 6 textos.</p></div>
        <div className="ck-actions"><BotonEnlace href="/certificados" variante="ghost" icono="arrow-left">Volver a certificados</BotonEnlace></div>
      </header>
      <section className="ck-card cxp-guide p-6 max-sm:p-4">
        <div className="cxp-guide__zonas"><span className="ck-lbl">Cómo se arma el texto del certificado</span><Zonas ejemplo /></div>
        <div className="cxp-guide__ph"><span className="ck-lbl">Marcadores</span>
          <div className="cxp-phgrp"><small><Icono n="wand-sparkles" /> Se resuelven solos con el paciente</small>
            <div>{MARCADORES.filter((m) => m[2]).map(([m, d]) => <code key={m} className="cxp-chip" title={d}>{m}</code>)}</div></div>
          <div className="cxp-phgrp"><small><Icono n="hand" /> El médico los completa al emitir</small>
            <div>{MARCADORES.filter((m) => !m[2]).map(([m, d]) => <code key={m} className="cxp-chip cxp-chip--man" title={d}>{m}</code>)}</div></div>
        </div>
      </section>
      <div className="cxp-idibar">
        <PestanasGoo className="cxp-tabs" etiqueta="Idioma" activa={idi} onCambiar={(v) => setIdi(v as IdiomaCert)}
          pestanas={idiomas.map((x) => ({ valor: x.codigo, etiqueta: x.nombre, bandera: x.bandera, color: '#0284c7', contador: (x.fijo ? pers(x.codigo) : 0) || undefined }))} />
        <div className="flex flex-wrap gap-2">
          {actual && !actual.fijo && <Boton variante="ghost" tamano="sm" icono="languages" onClick={() => setModIdi({ editar: actual })}>Textos del PDF en {actual.nombre_es.toLowerCase()}</Boton>}
          <Boton variante="soft" tamano="sm" icono="plus" onClick={() => setModIdi({ editar: null })}>Agregar idioma</Boton>
        </div>
      </div>
      {actual && !actual.fijo && <p className="cxp-idinota"><Bandera pais={actual.bandera} /> {actual.nombre_es}: {actual.certificados ? `${nf(actual.certificados)} certificado(s) emitidos en este idioma. ` : ''}Las plantillas se tradujeron al crearlo; edítalas aquí como cualquier otra.</p>}
      {actual && <div><Suspense fallback={<div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>}><SeccionDiseno idioma={idi} nombre={actual.nombre_es} /></Suspense></div>}
      <section className="flex flex-col gap-4">{datos && <header className="flex flex-col gap-2"><h2 className="m-0 text-base font-semibold">Texto de cada tipo</h2>
        <p className="m-0 text-sm text-muted-foreground">Lo que va en la pieza «Texto del documento». Cada tipo cambia solo su texto; el diseño de arriba es el mismo para los seis.</p></header>}
      {!datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : <div className="cxp-grid grid gap-6" role="tabpanel">
        {LISTA_TIPOS.map((tipo, i) => {
          const t = TIPOS[tipo], txt = textoActual(filas, tipo, idi), def = esDefault(filas, tipo, idi), fila = filas.find((f) => f.tipo === tipo && f.idioma === idi);
          const nph = (txt.match(/\[[A-ZÁÉÍÓÚÑ_]+\]/g) ?? []).length;
          return (
            <article key={`${idi}-${tipo}`} className="ck-card cxp-card p-6 max-sm:p-4" style={{ ['--k' as string]: t.color, ['--i' as string]: i }}>
              <header className="cxp-card__head"><span className="cxp-card__tile"><Icono n={t.ico} /></span>
                <div className="cxp-card__t"><h2>{t.corto}</h2><small>Certificado {t.corto.toLowerCase()}</small></div>
                {actual?.fijo === false ? <span className="ck-tag"><Icono n="languages" /> {actual.nombre_es}</span>
                  : <span className={`ck-tag${def ? '' : ' ck-tag--info'}`}><Icono n={def ? 'shield-check' : 'sparkles'} /> {def ? 'Por defecto' : 'Personalizada'}</span>}</header>
              <div className="cxp-prev" dangerouslySetInnerHTML={{ __html: htmlSeguro(txt) }} />
              <div className="cxp-meta">
                {fila ? <span><Icono n="clock" /> {dmyHm(fila.fecha)}</span> : <span><Icono n="clipboard-list" /> Texto del sistema</span>}
                <span><Icono n="type" /> {nf(txt.length)} caracteres</span>
                {nph > 0 && <span><Icono n="braces" /> {nph} marcador{nph === 1 ? '' : 'es'}</span>}
              </div>
              <footer className="cxp-card__acts flex flex-wrap gap-2">
                <Boton variante="soft" tamano="sm" icono="pencil" onClick={() => setEd({ tipo, idioma: idi, texto: txt, textoEs: textoActual(filas, tipo, 'es') })}>Editar</Boton>
                <Boton variante="ghost" tamano="sm" icono="eye" onClick={() => setPv({ tipo, idioma: idi, texto: txt })}>Vista previa</Boton>
                {!def && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => void restaurar(tipo)}>Restaurar</Boton>}
              </footer>
            </article>);
        })}
      </div>}</section>
      <EditorPlantilla p={ed} onCerrar={() => setEd(null)} onGuardado={refrescar} />
      <VistaPrevia v={pv} onCerrar={() => setPv(null)} />
      <ModalIdioma abierto={!!modIdi} editar={modIdi?.editar ?? null} existentes={idiomas.map((x) => x.codigo)} onCerrar={() => setModIdi(null)}
        onListo={(c) => { refrescar(); setIdi(c); }} />
    </div>
  );
}
