import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MODALIDAD_PACS, SECCIONES_INFORME, type DatosInformePacs, type EstudioPacs, type OpcionesPacs } from '@ecovita/shared';
import { abrirMenu, BotonEnlace, BotonIcono, fechaHora, Icono, Pagina, Tarjeta, Vacio } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { CabeceraEstudio, Migas } from '../comun/Bloques';
import { SECCION } from '../comun/clases';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { TagEstado, nombrePac, sigla } from '../comun/piezas';
import { EditorHoja } from '../hoja/EditorHoja';
import { datosEstudio } from '../hoja/datosEstudio';
import { useInforme } from './useInforme';
import { Plantillas } from './Plantillas';
import { Firmante, nombreMedico } from './Firmante';
import { Critico } from './Critico';
import { Imagenes, Notas, Versiones, abrirVisor } from './Lateral';
import { Barra } from './Barra';
import { MedidasEquipo } from './MedidasEquipo';
import { VistaPrevia } from './VistaPrevia';
import { EnvioHost, abrirEnvio } from '../envio/host';
import { AsistenteIa } from '../ia/AsistenteIa';
import * as pdf from '../pdf';

/**
 * Informe médico (pacs.php?modo=informe&id=N → /pacs/:id/informe): plantillas rápidas, la hoja única con las 4
 * secciones (inf-2, títulos fijos y campos), el médico firmante con su firma y, a la derecha, imágenes, notas y versiones firmadas. Firmado o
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
  if (fallo) return <Pagina><Vacio error icono="circle-x" titulo="No se pudo abrir el informe" detalle={String(fallo)}
    extra={<BotonEnlace variante="ghost" icono="arrow-left" href={api.rutas.lista}>Volver a PACS</BotonEnlace>} /></Pagina>;
  if (!op || !e || !d) return <Pagina><div className="contents" aria-busy="true"><Skeleton className="h-8 w-48" /><Skeleton className="h-32" /><Skeleton className="h-96" /></div></Pagina>;
  return <Cuerpo key={`${e.id}-${vuelta}`} e={e} d={d} op={op} recargar={() => void recargar()} />;
}

function Cuerpo({ e, d, op, recargar }: { e: EstudioPacs; d: DatosInformePacs; op: OpcionesPacs; recargar: () => void }) {
  const ir = useNavigate(), m = MODALIDAD_PACS[e.modalidad] ?? MODALIDAD_PACS.OTR, p = op.perm;
  const nombreF = (fid: number) => { const x = op.medicos.find((y) => y.id === fid); return x ? nombreMedico(x) : 'el médico seleccionado'; };
  const [alFirmarEnviar, setAlFirmarEnviarE] = useState(() => { try { return localStorage.getItem('pacsAlFirmarEnviar') === '1'; } catch { return false; } });
  const setAlFirmarEnviar = (v: boolean) => { setAlFirmarEnviarE(v); try { localStorage.setItem('pacsAlFirmarEnviar', v ? '1' : '0'); } catch { /* sin almacenamiento */ } };
  // pacs-m2: con hallazgo crítico se vuelve al estudio con «Avisar» abierto (el envío al paciente espera)
  const s = useInforme(e, d, nombreF, (crit) => { ir(crit ? `${api.rutas.ver(e.id)}?avisar=1` : api.rutas.ver(e.id)); if (!crit && alFirmarEnviar && op.perm.informar) abrirEnvio(e.id); });
  const [prev, setPrev] = useState(false);
  const datos = useMemo(() => datosEstudio(e), [e]);
  const { datos: frases } = useConsulta(api.CLAVE_FRASES, api.frases);
  const ro = s.soloLectura || !p.informar, firmado = s.estado === 'final', inf = d.informe;
  const mas = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'scan-eye', txt: 'Ver estudio y visor', href: api.rutas.ver(e.id) },
    e.archivos.some((a) => a.es_imagen) && { ico: 'app-window', txt: 'Abrir visor en ventana (Alt+V)', fn: () => abrirVisor(e.id) },
    !!inf && { ico: 'file-text', txt: 'Ver PDF', fn: () => pdf.verPdf(e.id) },
  ]);
  const estadoInf = firmado ? <Insignia tono="ok" icono="badge-check">Firmado{(inf?.version ?? 1) > 1 ? ` · v${inf?.version}` : ''}</Insignia>
    : s.estado === 'corregido' ? <Insignia tono="aviso" icono="pencil">En corrección · v{inf?.version ?? 1}</Insignia>
    : s.estado ? <Insignia tono="aviso" icono="file-pen-line">Borrador</Insignia> : <Insignia tono="info" icono="sparkles">Informe nuevo</Insignia>;
  return (
    <Pagina>
      <Migas tramos={[{ t: 'PACS', a: api.rutas.lista, icono: 'monitor' }, { t: e.numero, a: api.rutas.ver(e.id) }, { t: 'Informe' }]} />
      <CabeceraEstudio icono={m.ico} sigla={sigla(e.modalidad)} numero={e.numero} titulo={`Informe · ${e.tipo}`}
        datos={<><span className="inline-flex items-center gap-2 font-semibold text-foreground [&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n="user-round" />{nombrePac(e.paciente)}</span>
          <span>{e.paciente.edad != null ? `${e.paciente.edad} años` : 'Edad —'} · {e.paciente.sexo === 'F' ? 'Femenino' : e.paciente.sexo === 'M' ? 'Masculino' : '—'}</span><span>{fechaHora(e.realizado ?? e.solicitado)}</span></>}
        etiquetas={<>{estadoInf}<TagEstado e={e.estado} /></>}
        acciones={<><BotonEnlace variante="ghost" icono="scan-eye" href={api.rutas.ver(e.id)}>Abrir visor</BotonEnlace>
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => mas(ev.currentTarget)} /></>} />
      {s.cancelado ? <Aviso tono="peligro" icono="ban">El estudio está cancelado: el informe es de solo lectura. Reábrelo desde el visor para editarlo.</Aviso>
        : firmado ? <Aviso tono="info" icono="lock">Informe <b>firmado</b>{inf?.firmado ? ` el ${fechaHora(inf.firmado)}` : ''}: es de solo lectura. Para corregirlo usa <b>«Corregir informe firmado»</b>.</Aviso>
        : !p.informar && <Aviso tono="info" icono="eye">Solo lectura: no tienes permiso para informar estudios.</Aviso>}
      <div className="grid items-start gap-6 rejilla-informe">
        <div className="grid min-w-0 gap-6 xl:row-span-2">
          {!ro && <Plantillas estudioId={e.id} firmante={s.firmante} aplicada={s.plantilla} lista={d.plantillas} deModalidad={d.deModalidad} modalidad={e.modalidad} tipo={e.tipo} puedeEditar={p.editar} editores={s.editores} textos={s.textos}
            alAplicar={s.aplicarPlantilla} recargar={recargar} />}
          <Tarjeta libre clase={SECCION} aria-label="Informe">
            <EditorHoja ref={(r) => { SECCIONES_INFORME.forEach((x) => { s.editores.current[x.k] = r ? r.seccion(x.k) : null; }); }}
              inicial={inf ?? {}} datos={datos} soloLectura={ro} alCambiar={s.marcar} frases={frases ?? []} modalidad={e.modalidad} />
          </Tarjeta>
          {(!ro || s.critico) && <Critico activo={s.critico} texto={s.criticoTxt} onActivo={s.setCritico} onTexto={s.setCriticoTxt} bloqueado={ro} />}
          <Firmante medicos={op.medicos} valor={s.firmante} onCambiar={s.setFirmante} bloqueado={ro} />
        </div>
        {/* En pantallas angostas va antes de la hoja, como siempre; al lado, desde 1280 px */}
        {!ro && <AsistenteIa estudio={e} editores={s.editores} textos={s.textos} alCambiar={s.marcar} clase="max-xl:order-first" />}
        <aside className="grid min-w-0 gap-6 xl:col-start-2"><Imagenes e={e} /><MedidasEquipo informes={e.medidas_equipo ?? []} editores={s.editores} alCambiar={s.marcar} soloLectura={ro} /><Notas e={e} /><Versiones lista={d.versiones} /></aside>
      </div>
      {(p.informar || firmado) && <Barra id={e.id} aviso={s.aviso} firmado={firmado} cancelado={s.cancelado} puedeReabrir={p.informar}
        guardar={() => void s.guardar(false).catch(() => null)} firmar={() => void s.firmar()} reabrir={() => void s.reabrir().then((ok) => ok && recargar())} previa={() => setPrev(true)} enviar={() => abrirEnvio(e.id, recargar)} puedeEnviar={p.informar} alFirmarEnviar={alFirmarEnviar} setAlFirmarEnviar={setAlFirmarEnviar} />}
      <EnvioHost />
      {prev && <VistaPrevia obtener={() => import('../pdf/archivo').then((m) => m.docVistaPrevia(e.id, s.textos(), s.firmante))} onCerrar={() => setPrev(false)} firmar={() => { setPrev(false); void s.firmar(); }} />}
    </Pagina>
  );
}
