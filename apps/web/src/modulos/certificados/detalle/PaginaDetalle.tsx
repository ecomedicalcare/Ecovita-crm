import { useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Bandera, Boton, BotonIcono, CabeceraPagina, Cargando, EstadoCarga, Icono, Pagina, Tarjeta, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { CAJA, CAJA_TIT, ROTULO, TONO, conK } from '../clases';
import { infoIdioma } from '../pdf/otros';
import { useConsulta } from '@/lib/consulta';
import { claveDetalle, detalle, pdfDatos } from '../api';
import { copiarEnlace, emitirCert } from '../acciones';
import { abrirCert } from '../eventos';
import { HostCert } from '../Host';
import { menuDetalle, menuEnviar, ver, type RefCert } from '../menus';
import { urlValidarCert } from '../pdf/hoja';
import { docCert } from '../diseno/documento';
import { useAccCert, useOpcEstado } from '../useAcc';
import { DIAS_POR_VENCER, ESTADOS, TIPOS, cedulaRD, dmy, dmyHm, dr, pctVig } from '../util';
import { Actividad } from './Actividad';
import { TarjetaApostilla } from './Apostilla';
import { FirmaSello } from './FirmaSello';
import '@/estilos/modulos-propios.css';
import { escribirDoc } from '@/lib/ventanaDoc';

/** Detalle de un certificado (modo ver): ruta, hero con acciones, datos, signos, actividad, vigencia y verificación. */
export default function PaginaDetalle() {
  const id = Number(useParams().id) || 0;
  const nav = useNavigate();
  const a = useAccCert(), oe = useOpcEstado();
  const [sp] = useSearchParams();
  useEffect(() => { // ?pdf=1 (Historia clínica, ficha del paciente): esta pestaña muestra el certificado listo para imprimir
    if (sp.get('pdf') === '1' && id) void pdfDatos(id).then(async (d) => { escribirDoc(window, await docCert([d])); }).catch((e: Error) => toast('error', `No se pudo abrir el PDF: ${e.message}`));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { datos: c, error } = useConsulta(claveDetalle(id), () => detalle(claveDetalle(id)), { mantener: true });
  if (error) return <Pagina><Vacio caso="error" icono="search-x" titulo={String(error)} accion={<Boton variante="soft" icono="arrow-left" onClick={() => nav('/certificados')}>Volver a certificados</Boton>} /></Pagina>;
  if (!a && oe.error) return <Pagina><EstadoCarga q={oe} titulo="No se pudo abrir Certificados" /></Pagina>;
  if (!c || !a) return <Pagina><Cargando clase="p-4" /></Pagina>;
  const t = TIPOS[c.tipo] ?? { corto: c.tipo, ico: 'file-text', color: '#0284c7' }, p = c.paciente, m = c.medico, sv = c.sv, e = ESTADOS[c.efectivo], perm = a.op.perm;
  const borrador = c.estado === 'borrador', num = c.numero || 'Borrador';
  const doc = p.cedula ? cedulaRD(p.cedula) : p.pasaporte ?? '', idi = infoIdioma(c.idioma), drest = c.dias_restantes, url = urlValidarCert(c.qr_token);
  const ref: RefCert = { id: c.id, numero: c.numero, estado: c.estado, qr_token: c.qr_token, paciente_id: p.id, renovable: c.renovable, email: p.email, tel: p.telefono, eval: c.evaluacion_id };
  const peso = sv.peso ? (sv.peso_unidad === 'lbs' ? Math.round(sv.peso * 2.20462 * 10) / 10 : sv.peso) : null;
  const imc = sv.peso && sv.talla ? Math.round((sv.peso / (sv.talla / 100) ** 2) * 10) / 10 : null;
  const haySv = !!(sv.ta_s || sv.fc || sv.peso || sv.resp || sv.talla);
  const dato = (dt: string, dd: React.ReactNode, ancho = false) => (
    <div className={ancho ? 'sm:col-span-2' : undefined}><dt className={ROTULO}>{dt}</dt><dd className="m-0 text-sm font-semibold wrap-anywhere [&_small]:block [&_small]:text-xs [&_small]:font-medium [&_small]:text-muted-foreground">{dd}</dd></div>);
  const signo = (t: string, v: React.ReactNode, u: string) => (
    <span className="flex flex-col rounded-lg border border-primary/18 bg-primary/7 p-2"><small className={ROTULO}>{t}</small><b className="text-lg leading-tight font-extrabold tabular-nums">{v}</b><em className="text-xs text-muted-foreground not-italic">{u}</em></span>);
  return (
    <Pagina>
      <nav className="flex items-center gap-2 text-sm text-muted-foreground [&>svg]:size-3.5" aria-label="Ruta"><Link className="inline-flex items-center gap-2 text-muted-foreground no-underline hover:text-primary [&>svg]:size-4" to="/certificados"><Icono n="scroll-text" /> Certificados</Link><Icono n="chevron-right" /><span className="font-mono font-bold text-foreground">{num}</span></nav>
      <CabeceraPagina icono={t.ico} titulo={`Certificado ${t.corto}`}
        sub={<span className="flex flex-col gap-2">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 [&>svg]:size-4"><Icono n="user-round" /> <Link className="font-bold text-foreground no-underline hover:underline" to={`/pacientes/${p.id}`}>{`${p.nombre} ${p.apellido}`}</Link>
            {p.edad ? <span>· {p.edad} años</span> : null}{doc ? <span>· {doc}</span> : null}<span className="font-mono">· {num}</span></span>
          <span className="flex flex-wrap gap-1" style={conK(t.color)}>
            <Insignia tono={TONO[e.tono]} icono={e.ico}>{e.lbl}</Insignia>
            <Insignia tono={c.apto ? 'ok' : 'aviso'} icono={c.apto ? 'badge-check' : 'circle-x'}>{c.apto ? 'Apto' : 'No apto'}</Insignia>
            <Insignia><Bandera pais={idi.bandera} tamano="sm" /> {idi.nombre}</Insignia>
            {c.empresa && <Insignia tono="info" icono="building-2">{c.empresa.nombre}</Insignia>}
            {c.destino && <Insignia icono="plane">{c.destino}</Insignia>}
            {c.apostilla.pedir && <Insignia tono="info" icono="stamp">{c.apostilla.archivo ? 'Apostillado' : 'Para apostillar'}</Insignia>}
          </span></span>}
        acciones={<div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:*:not-last:flex-1">
          {borrador && perm.crear && <Boton variante="primary" icono="badge-check" onClick={() => void emitirCert(c.id)}>Emitir</Boton>}
          <Boton variante={borrador ? 'ghost' : 'primary'} icono="file-text" onClick={() => ver(c.id)}>{borrador ? 'Vista previa' : 'Ver PDF'}</Boton>
          {(c.estado === 'activo' || borrador) && perm.editar && <Boton variante="ghost" icono="pencil" onClick={() => abrirCert({ modo: 'editar', id: c.id })}>Editar</Boton>}
          {c.renovable && perm.crear && <Boton variante="warn" icono="refresh-cw" onClick={() => abrirCert({ modo: 'renovar', id: c.id, numero: c.numero })}>Renovar</Boton>}
          {c.estado !== 'anulado' && !borrador && <Boton variante="ghost" icono="send" onClick={(ev) => menuEnviar(ev.currentTarget, ref)}>Enviar</Boton>}
          <BotonIcono icono="ellipsis" etiqueta="Más acciones" onClick={(ev) => menuDetalle(ev.currentTarget, ref, a, () => nav('/certificados'))} />
        </div>} />
      {c.estado === 'anulado' && <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 p-4 text-sm text-destructive-texto [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none" role="alert"><Icono n="ban" /> <div><strong>Certificado anulado</strong>
        {c.fecha_anulacion ? ` — ${dmyHm(c.fecha_anulacion)}` : ''}{c.motivo_anulacion && <><br />Motivo: {c.motivo_anulacion}</>}</div></div>}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-detalle-cert">
        <div className="flex min-w-0 flex-col gap-4">
          <Tarjeta como="section" clase={CAJA}>
            <h2 className={CAJA_TIT}><Icono n="file-badge" /> Datos del certificado</h2>
            <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {dato('Médico emisor', <>{m ? `${dr(m.sexo)} ${m.nombre} ${m.apellido}` : '—'}<small>{m ? [m.especialidad, m.subespecialidad].filter(Boolean).join(' · ') : ''}</small></>)}
              {dato('Exequátur · CMD', <>{m?.exequatur || '—'}{m?.cmd ? ` · ${m.cmd}` : ''}</>)}
              {c.cofirmante && dato('Co-firmante', `${dr(c.cofirmante.sexo)} ${c.cofirmante.nombre}`)}
              {dato('Fecha de emisión', c.fecha_emision ? dmyHm(c.fecha_emision) : 'Sin emitir: recibe número y QR al pulsar «Emitir»')}
              {dato('Idioma', <><Bandera pais={idi.bandera} tamano="sm" /> {idi.nombre}</>)}
              {dato('Aptitud', <>{c.apto ? 'Apto' : 'No apto'}{!c.apto && c.justificacion_no_apto && <small>{c.justificacion_no_apto}</small>}</>)}
              {c.diagnostico && dato('Diagnóstico', c.diagnostico, true)}
              {c.reposo_dias ? dato('Días de reposo', `${c.reposo_dias} días`) : null}
              {c.fecha_inicio && dato('Período', `${dmy(c.fecha_inicio)} — ${c.fecha_fin ? dmy(c.fecha_fin) : '…'}`)}
              {c.observaciones && dato('Observaciones', <span className="font-medium leading-relaxed">{c.observaciones}</span>, true)}
            </dl>
            {haySv && <>
              <h3 className={CAJA_TIT}><Icono n="heart-pulse" /> Signos vitales</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                {sv.ta_s ? signo('TA', `${sv.ta_s}/${sv.ta_d}`, 'mmHg') : null}
                {sv.fc ? signo('FC', sv.fc, 'l/m') : null}
                {sv.resp ? signo('Resp.', sv.resp, 'r/m') : null}
                {peso ? signo('Peso', peso, sv.peso_unidad ?? '') : null}
                {sv.talla ? signo('Talla', sv.talla, 'cm') : null}
                {imc ? signo('IMC', imc, 'kg/m²') : null}
              </div>
            </>}
          </Tarjeta>
          <Actividad items={c.actividad} />
        </div>
        <aside className="flex min-w-0 flex-col gap-4 max-lg:order-first">
          <FirmaSello c={c} editar={perm.editar && c.estado !== 'anulado'} />
          <TarjetaApostilla c={c} editar={perm.editar} />
          {c.fecha_vencimiento && c.estado !== 'anulado' && drest !== null && <Tarjeta como="section" clase={CAJA}>
            <h2 className={CAJA_TIT}><Icono n="timer" /> Vigencia del QR</h2>
            <div className="flex items-center gap-4">
              <span className="dm-anillo block size-16 flex-none" data-estado={drest < 0 ? 'anulada' : drest <= DIAS_POR_VENCER ? 'pronto' : undefined}
                style={{ ['--p' as string]: `${pctVig(drest, c.dias_vigencia)}%` }} aria-hidden="true" />
              <span className="flex flex-col"><b>{drest < 0 ? 'Vencido' : `${drest} día${drest === 1 ? '' : 's'} restantes`}</b><small className="text-xs text-muted-foreground">{c.dias_vigencia} días · vence el {dmy(c.fecha_vencimiento)}</small></span>
            </div>
          </Tarjeta>}
          {!borrador && <Tarjeta como="section" clase={CAJA}>
            <h2 className={CAJA_TIT}><Icono n="qr-code" /> Verificación</h2>
            <div className="flex flex-col gap-2">
              <span className={ROTULO}>Enlace de validación</span>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted py-1 pr-1 pl-4"><a className="min-w-0 flex-1 truncate text-xs text-primary dark:text-primary-claro no-underline hover:underline" href={url} target="_blank" rel="noopener noreferrer">{url}</a><BotonIcono icono="copy" etiqueta="Copiar enlace" onClick={() => void copiarEnlace(c.qr_token)} /></div>
              {c.codigo_corto && <><span className={ROTULO}>Código corto</span><div className="self-start rounded-md border border-dashed border-primary/40 bg-primary/8 px-4 py-2 font-mono text-lg font-extrabold tracking-widest">{c.codigo_corto}</div></>}
              {c.pdf_hash && <><span className={ROTULO}>Hash del PDF (SHA-256)</span><div className="rounded-md border border-border bg-muted p-2 font-mono text-xs leading-normal break-all">{c.pdf_hash}
                {c.pdf_generado_en && <small className="mt-1 block font-sans break-normal text-muted-foreground">Generado el {dmyHm(c.pdf_generado_en)} — se recalcula si el certificado se edita.</small>}</div></>}
            </div>
          </Tarjeta>}
          {c.evaluacion_id && <Tarjeta como="button" type="button" libre clase="flex w-full cursor-pointer items-center gap-4 p-4 text-left text-foreground transition hover:-translate-y-0.5 hover:shadow-md [&>svg:first-child]:size-10 [&>svg:first-child]:rounded-lg [&>svg:first-child]:bg-ok/12 [&>svg:first-child]:p-2 [&>svg:first-child]:text-ok-texto [&>svg:last-child]:text-muted-foreground"
            onClick={() => a.evaluacion(p.id, c.evaluacion_id)}>
            <Icono n="stethoscope" /><span className="flex min-w-0 flex-1 flex-col"><b className="text-sm">Evaluación médica</b><small className="text-xs text-muted-foreground">Ver la evaluación {c.evaluacion_vinculada ? 'vinculada' : 'más reciente'} del paciente</small></span><Icono n="chevron-right" /></Tarjeta>}
        </aside>
      </div>
      <HostCert a={a} />
    </Pagina>
  );
}
