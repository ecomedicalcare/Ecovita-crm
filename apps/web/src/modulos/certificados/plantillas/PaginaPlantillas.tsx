import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { IdiomaCert, TipoCert } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, PestanasGoo, confirmar, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { CLAVE_OPC, enviar } from '../api';
import { LISTA_TIPOS, TIPOS, dmyHm } from '../util';
import { DEFAULTS_ADMIN } from './defaults';
import { EditorPlantilla, VistaPrevia, Zonas, type PedidoPla } from './EditorPlantilla';
import { MARCADORES, esDefault, htmlSeguro, textoActual, type FilaPla } from './util';
import '../certificados.css';
import './plantillas.css';

/** Plantillas de certificados (certificados-plantillas-admin.php): guía de zonas y marcadores, pestañas por idioma y 6 tarjetas por idioma. */
const CLAVE = '/api/certificados/plantillas';
export default function PaginaPlantillas() {
  const { datos } = useConsulta(CLAVE, () => api<{ rows: FilaPla[] }>(CLAVE), { mantener: true });
  const [idi, setIdi] = useState<IdiomaCert>('es');
  const [ed, setEd] = useState<PedidoPla | null>(null);
  const [pv, setPv] = useState<{ tipo: TipoCert; idioma: IdiomaCert; texto: string } | null>(null);
  const filas = datos?.rows ?? [];
  const refrescar = () => { invalidar(CLAVE); invalidar(CLAVE_OPC); };
  const pers = (i: IdiomaCert) => LISTA_TIPOS.filter((t) => !esDefault(filas, t, i)).length;
  const restaurar = async (tipo: TipoCert) => {
    if (!(await confirmar({ title: `¿Restaurar plantilla ${TIPOS[tipo].corto}?`, html: 'Se reemplazará el texto actual con el <strong>texto por defecto del sistema</strong>.<br><small class="ck-muted">Esta acción no se puede deshacer.</small>',
      confirmButtonColor: '#d97706', confirmButtonText: 'Restaurar' })).isConfirmed) return;
    try { await enviar('plantilla', { tipo, idioma: idi, contenido_base: DEFAULTS_ADMIN[idi][tipo] }); toast('ok', 'Restaurada'); refrescar(); }
    catch (e) { toast('error', (e as Error).message || 'No se pudo restaurar'); }
  };
  return (
    <div className="ck-page cx-page cxp-page" style={{ ['--ck-acc' as string]: '#0284c7', ['--ck-acc2' as string]: '#38bdf8' }}>
      <nav className="cx-crumb" aria-label="Ruta"><Link to="/certificados"><Icono n="scroll-text" /> Certificados</Link><Icono n="chevron-right" /><span>Plantillas</span></nav>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="layout-template" /></span> Plantillas de certificados</h1>
          <p className="ck-sub">El texto que se carga solo en el cuerpo del certificado al elegir cada tipo. Cada idioma tiene su propio juego de 6 plantillas.</p></div>
        <div className="ck-actions"><BotonEnlace href="/certificados" variante="ghost" icono="arrow-left">Volver a certificados</BotonEnlace></div>
      </header>
      <section className="ck-card cxp-guide">
        <div className="cxp-guide__zonas"><span className="ck-lbl">Cómo se arma el certificado</span><Zonas ejemplo /></div>
        <div className="cxp-guide__ph"><span className="ck-lbl">Marcadores</span>
          <div className="cxp-phgrp"><small><Icono n="wand-sparkles" /> Se resuelven solos con el paciente</small>
            <div>{MARCADORES.filter((m) => m[2]).map(([m, d]) => <code key={m} className="cxp-chip" title={d}>{m}</code>)}</div></div>
          <div className="cxp-phgrp"><small><Icono n="hand" /> El médico los completa al emitir</small>
            <div>{MARCADORES.filter((m) => !m[2]).map(([m, d]) => <code key={m} className="cxp-chip cxp-chip--man" title={d}>{m}</code>)}</div></div>
        </div>
      </section>
      <PestanasGoo className="cx-tabs" etiqueta="Idioma" activa={idi} onCambiar={(v) => setIdi(v as IdiomaCert)}
        pestanas={[{ valor: 'es', etiqueta: '🇩🇴 Español', color: '#0284c7', contador: pers('es') || undefined }, { valor: 'en', etiqueta: '🇬🇧 English', color: '#0284c7', contador: pers('en') || undefined }]} />
      {!datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : <div className="cxp-grid" role="tabpanel">
        {LISTA_TIPOS.map((tipo, i) => {
          const t = TIPOS[tipo], txt = textoActual(filas, tipo, idi), def = esDefault(filas, tipo, idi), fila = filas.find((f) => f.tipo === tipo && f.idioma === idi);
          const nph = (txt.match(/\[[A-ZÁÉÍÓÚÑ_]+\]/g) ?? []).length;
          return (
            <article key={`${idi}-${tipo}`} className="ck-card cxp-card" style={{ ['--k' as string]: t.color, ['--i' as string]: i }}>
              <header className="cxp-card__head"><span className="cxp-card__tile"><Icono n={t.ico} /></span>
                <div className="cxp-card__t"><h2>{t.corto}</h2><small>Certificado {t.corto.toLowerCase()}</small></div>
                <span className={`ck-tag${def ? '' : ' ck-tag--info'}`}><Icono n={def ? 'shield-check' : 'sparkles'} /> {def ? 'Por defecto' : 'Personalizada'}</span></header>
              <div className="cxp-prev" dangerouslySetInnerHTML={{ __html: htmlSeguro(txt) }} />
              <div className="cxp-meta">
                {fila ? <span><Icono n="clock" /> {dmyHm(fila.fecha)}</span> : <span><Icono n="clipboard-list" /> Texto del sistema</span>}
                <span><Icono n="type" /> {nf(txt.length)} caracteres</span>
                {nph > 0 && <span><Icono n="braces" /> {nph} marcador{nph === 1 ? '' : 'es'}</span>}
              </div>
              <footer className="cxp-card__acts">
                <Boton variante="primary" tamano="sm" icono="pencil" onClick={() => setEd({ tipo, idioma: idi, texto: txt, textoEs: textoActual(filas, tipo, 'es') })}>Editar</Boton>
                <Boton variante="ghost" tamano="sm" icono="eye" onClick={() => setPv({ tipo, idioma: idi, texto: txt })}>Vista previa</Boton>
                {!def && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => void restaurar(tipo)}>Restaurar</Boton>}
              </footer>
            </article>);
        })}
      </div>}
      <EditorPlantilla p={ed} onCerrar={() => setEd(null)} onGuardado={refrescar} />
      <VistaPrevia v={pv} onCerrar={() => setPv(null)} />
    </div>
  );
}
