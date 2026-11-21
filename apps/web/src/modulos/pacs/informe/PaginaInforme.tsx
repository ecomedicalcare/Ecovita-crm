import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MODALIDAD_PACS, SECCIONES_INFORME, type DatosInformePacs, type EstudioPacs, type OpcionesPacs } from '@ecovita/shared';
import { BotonEnlace, BotonIcono, Icono, abrirMenu, fechaHora } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { TagEstado, nombrePac } from '../comun/piezas';
import { EditorPacs } from '../editor/EditorPacs';
import { useInforme } from './useInforme';
import { Plantillas } from './Plantillas';
import { Firmante, nombreMedico } from './Firmante';
import { Imagenes, Notas, Versiones, abrirVisor } from './Lateral';
import { Barra } from './Barra';
import { VistaPrevia } from './VistaPrevia';
import { EnvioHost, abrirEnvio } from '../envio/host';
import { AsistenteIa } from '../ia/AsistenteIa';
import '../pacs.css';
import '../estudio/estudio.css';
import './informe.css';
import * as pdf from '../pdf';

/**
 * Informe radiológico (pacs.php?modo=informe&id=N → /pacs/:id/informe): plantillas rápidas, las 4 secciones en el
 * editor tipo Word, el médico firmante con su firma y, a la derecha, imágenes, notas y versiones firmadas. Firmado o
 * con el estudio cancelado queda de solo lectura. Al firmar vuelve al visor del estudio.
 */
export default function PaginaInforme() {
  const id = Number(useParams().id) || 0;
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const ke = api.claveEstudio(id), { datos: e, error, recargar: rE } = useConsulta(ke, () => api.estudio(ke));
  const ki = api.claveInforme(id), { datos: d, error: errI, recargar: rI } = useConsulta(ki, () => api.datosInforme(ki));
  const [vuelta, setVuelta] = useState(0);
  const recargar = async () => { await Promise.all([rE(), rI()]); setVuelta((v) => v + 1); };
  const fallo = error ?? errI;
  if (fallo) return <div className="ck-page"><div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div>
    <div className="ck-empty__t">No se pudo abrir el informe</div><div className="ck-empty__s">{String(fallo)}</div><Link className="ck-btn ck-btn--ghost" to={api.rutas.lista}>Volver a PACS</Link></div></div>;
  if (!op || !e || !d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  return <Cuerpo key={`${e.id}-${vuelta}`} e={e} d={d} op={op} recargar={() => void recargar()} />;
}

function Cuerpo({ e, d, op, recargar }: { e: EstudioPacs; d: DatosInformePacs; op: OpcionesPacs; recargar: () => void }) {
  const ir = useNavigate(), m = MODALIDAD_PACS[e.modalidad] ?? MODALIDAD_PACS.OTR, p = op.perm;
  const nombreF = (fid: number) => { const x = op.medicos.find((y) => y.id === fid); return x ? nombreMedico(x) : 'el médico seleccionado'; };
  const [alFirmarEnviar, setAlFirmarEnviarE] = useState(() => { try { return localStorage.getItem('pacsAlFirmarEnviar') === '1'; } catch { return false; } });
  const setAlFirmarEnviar = (v: boolean) => { setAlFirmarEnviarE(v); try { localStorage.setItem('pacsAlFirmarEnviar', v ? '1' : '0'); } catch { /* sin almacenamiento */ } };
  const s = useInforme(e, d, nombreF, () => { ir(api.rutas.ver(e.id)); if (alFirmarEnviar && op.perm.informar) abrirEnvio(e.id); });
  const [prev, setPrev] = useState(false);
  const ro = s.soloLectura || !p.informar, firmado = s.estado === 'final', inf = d.informe;
  const mas = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'scan-eye', txt: 'Ver estudio y visor', href: api.rutas.ver(e.id) },
    e.archivos.some((a) => a.es_imagen) && { ico: 'app-window', txt: 'Abrir visor en ventana (Alt+V)', fn: () => abrirVisor(e.id) },
    !!inf && { ico: 'file-text', txt: 'Ver PDF', fn: () => pdf.verPdf(e.id) },
  ]);
  return (
    <div className="ck-page ck-apilado px-page px-verpage px-infpage" style={{ ['--ck-acc' as string]: '#0891b2', ['--ck-acc2' as string]: '#67e8f9' }}>
      <nav className="px-crumb" aria-label="Ruta"><Link to={api.rutas.lista}><Icono n="monitor" /> PACS</Link><Icono n="chevron-right" /><Link to={api.rutas.ver(e.id)}>{e.numero}</Link><Icono n="chevron-right" /><span>Informe</span></nav>
      <section className="ck-card px-hero px-hero--sm" style={{ ['--k' as string]: m.color }}>
        <span className="px-hero__tile"><Icono n={m.ico} /><b>{e.modalidad}</b></span>
        <div className="px-hero__t">
          <span className="ck-code">{e.numero}</span>
          <h1 className="px-hero__name">Informe · {e.tipo}</h1>
          <div className="px-hero__pac"><Icono n="user-round" /><b>{nombrePac(e.paciente)}</b>
            <span>{e.paciente.edad != null ? `${e.paciente.edad} años` : 'Edad —'} · {e.paciente.sexo === 'F' ? 'Femenino' : e.paciente.sexo === 'M' ? 'Masculino' : '—'}</span><span>{fechaHora(e.realizado ?? e.solicitado)}</span></div>
          <div className="px-hero__chips">
            {firmado ? <span className="ck-tag ck-tag--ok"><Icono n="badge-check" /> Firmado{(inf?.version ?? 1) > 1 ? ` · v${inf?.version}` : ''}</span>
              : s.estado === 'corregido' ? <span className="ck-tag ck-tag--warn"><Icono n="pencil" /> En corrección · v{inf?.version ?? 1}</span>
              : s.estado ? <span className="ck-tag ck-tag--warn"><Icono n="file-pen-line" /> Borrador</span> : <span className="ck-tag ck-tag--info"><Icono n="sparkles" /> Informe nuevo</span>}
            <TagEstado e={e.estado} />
          </div>
        </div>
        <div className="px-hero__acts">
          <BotonEnlace variante="ghost" icono="scan-eye" href={api.rutas.ver(e.id)}>Visor</BotonEnlace>
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => mas(ev.currentTarget)} />
        </div>
      </section>
      {s.cancelado ? <div className="px-alert px-alert--error" role="alert"><Icono n="ban" /> El estudio está cancelado: el informe es de solo lectura. Reábrelo desde el visor para editarlo.</div>
        : firmado ? <div className="px-ro"><Icono n="lock" /><span>Informe <b>firmado</b>{inf?.firmado ? ` el ${fechaHora(inf.firmado)}` : ''} — es de solo lectura. Para corregirlo usa <b>«Re-editar informe firmado»</b>.</span></div>
        : !p.informar && <div className="px-ro"><Icono n="eye" /><span>Solo lectura: no tienes permiso para informar estudios.</span></div>}
      <div className="px-ver px-inf">
        <div className="px-ver__main ck-apilado">
          {!ro && <Plantillas estudioId={e.id} firmante={s.firmante} lista={d.plantillas} deModalidad={d.deModalidad} modalidad={e.modalidad} tipo={e.tipo} puedeEditar={p.editar} editores={s.editores} textos={s.textos}
            alAplicar={s.aplicarPlantilla} recargar={recargar} />}
          {!ro && <AsistenteIa estudioId={e.id} editores={s.editores} textos={s.textos} alCambiar={s.marcar} />}
          {SECCIONES_INFORME.map((x, n) => (
            <section key={x.k} className="ck-card px-sec px-qsec">
              <h2 className="px-sec__t"><span className="px-num">{n + 1}</span> {x.t} {x.req ? <span className="px-req">*</span> : x.k === 'recomendaciones' && <span className="ck-muted px-opt">opcional</span>}</h2>
              <EditorPacs ref={(r) => { s.editores.current[x.k] = r; }} inicial={inf?.[x.k] ?? ''} soloLectura={ro} etiqueta={x.t} alCambiar={s.marcar}
                alto={x.k === 'hallazgos' ? 'lg' : x.k === 'conclusion' ? 'md' : 'sm'} placeholder={PH[x.k]} />
            </section>
          ))}
          <Firmante medicos={op.medicos} valor={s.firmante} onCambiar={s.setFirmante} bloqueado={ro} />
        </div>
        <aside className="px-ver__side ck-apilado"><Imagenes e={e} /><Notas e={e} /><Versiones lista={d.versiones} /></aside>
      </div>
      {(p.informar || firmado) && <Barra id={e.id} aviso={s.aviso} firmado={firmado} cancelado={s.cancelado} puedeReabrir={p.informar}
        guardar={() => void s.guardar(false).catch(() => null)} firmar={() => void s.firmar()} reabrir={() => void s.reabrir().then((ok) => ok && recargar())} previa={() => setPrev(true)} enviar={() => abrirEnvio(e.id, recargar)} puedeEnviar={p.informar} alFirmarEnviar={alFirmarEnviar} setAlFirmarEnviar={setAlFirmarEnviar} />}
      <EnvioHost />
      {prev && <VistaPrevia obtener={() => import('../pdf/archivo').then((m) => m.docVistaPrevia(e.id, s.textos(), s.firmante))} onCerrar={() => setPrev(false)} firmar={() => { setPrev(false); void s.firmar(); }} />}
    </div>
  );
}
const PH: Record<string, string> = { tecnica: 'Describe la técnica empleada (equipo, cortes, contraste…)', hallazgos: 'Describe los hallazgos del estudio…',
  conclusion: 'Impresión diagnóstica…', recomendaciones: 'Recomendaciones (opcional)…' };
