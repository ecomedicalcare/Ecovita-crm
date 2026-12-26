import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import type { ConsultaConsultorio } from '@ecovita/shared';
import { Boton, BotonEnlace, CabeceraPagina, Pagina, Tarjeta, fechaHora, toast } from '@/kit';
import { Aviso, SeccionPanel } from '@/components/ecognia/Bloques';
import { Vacio } from '@/components/ecognia/Vacio';
import { EsqueletoModulo } from '@/kit/EsqueletoModulo';
import { useConsulta } from '@/lib/consulta';
import { pdf } from '../../historia/api';
import { Datalists } from '../../historia/listas';
import { rutaExp } from '../../historia/rutas';
import { errorDe, hora, nombreDe, sexoTxt } from '../../historia/util';
import { BarraAcciones, Tecla } from '../../pacs/comun/BarraAcciones';
import { claveConsulta, consulta } from '../api';
import { Documentos } from './Documentos';
import { Ficha, Historial } from './Lados';
import { Lectura } from './Lectura';
import { Diagnostico, Examen, Motivo, SignosVitales, UnidadPeso } from './Secciones';
import { Plan } from './Plan';
import { useEdicion } from './useEdicion';

/**
 * Consulta en una sola página (con-3, docs/plan-consultorio.md §4.4 B; Carlos eligió la versión B el 24-dic-2026): la ficha
 * del paciente a la izquierda, la consulta en el centro y su historial a la derecha. Finalizada, solo se lee.
 */
export function PaginaConsulta() {
  const id = Number(useParams().id) || 0;
  return <Cargar key={id} id={id} />;
}

function Cargar({ id }: { id: number }) {
  // Cada visita pide la consulta de nuevo: con la copia guardada se podría escribir encima de lo último que se guardó
  const [visita] = useState(() => Date.now());
  const { datos: d, error, recargar } = useConsulta(`${claveConsulta(id)}&visita=${visita}`, () => consulta(id));
  if (d) return d.puede.editar ? <Edicion d={d} recargar={recargar} /> : <Finalizada d={d} recargar={recargar} />;
  if (!error) return <EsqueletoModulo cifras={0} pestanas={false} filas={5} />;
  return <Pagina><Vacio caso="error" titulo="No se pudo abrir la consulta." detalle={error} onReintentar={recargar} accion={<Volver />} /></Pagina>;
}

const Volver = () => <BotonEnlace icono="arrow-left" href="/consultorio">Consultorio</BotonEnlace>;

interface P { d: ConsultaConsultorio; recargar: () => unknown }
function Marco({ d, recargar, acciones, children, pie }: P & { acciones?: ReactNode; children: ReactNode; pie?: ReactNode }) {
  const { paciente: p, hc } = d.expediente, { cita } = d.detalle;
  const datos = [p.edad, sexoTxt(p.sexo), hc.numero_expediente, cita ? `Cita de las ${hora(cita.fecha)}` : ''].filter(Boolean).join(' · ');
  return (
    <Pagina>
      <CabeceraPagina icono="user-round" titulo={nombreDe(p)} sub={datos} acciones={<>{acciones}<Volver /></>} />
      <div className="grid items-start gap-6 lg:grid-cols-3 xl:grid-cols-4">
        <div className="min-w-0 lg:max-xl:col-span-3 xl:sticky xl:top-20"><h2 className="sr-only">Ficha del paciente</h2><Ficha d={d} recargar={recargar} /></div>
        <div className="grid min-w-0 gap-6 lg:col-span-2"><h2 className="sr-only">Consulta</h2>{children}</div>
        <div className="min-w-0 lg:sticky lg:top-20"><Historial d={d} /></div>
      </div>
      {pie}
    </Pagina>
  );
}

function Edicion({ d, recargar }: P) {
  const e = useEdicion(d);
  const p = { f: e.f, poner: e.poner, err: e.err, d };
  const nombre = nombreDe(d.expediente.paciente);
  // fcu-4 (N1): el control es la nota de evolución, en formato SOAP; al finalizarlo sale en Notas de evolución
  const soap = p.f.tipo === 'control';
  const secciones: { titulo: string; icono: string; extra?: ReactNode; ver: ReactNode }[] = [
    { titulo: soap ? 'S · Subjetivo: motivo y evolución' : 'Motivo y enfermedad actual', icono: 'message-square-heart', ver: <Motivo {...p} /> },
    { titulo: soap ? 'O · Objetivo: signos vitales' : 'Signos vitales', icono: 'heart-pulse', extra: <UnidadPeso {...p} />, ver: <SignosVitales {...p} /> },
    { titulo: soap ? 'O · Objetivo: examen físico' : 'Examen físico', icono: 'scan-heart', ver: <Examen {...p} /> },
    { titulo: soap ? 'A · Análisis: diagnóstico y evolución' : 'Diagnóstico', icono: 'target', ver: <Diagnostico {...p} /> },
    { titulo: soap ? 'P · Plan y medicamentos' : 'Plan y medicamentos', icono: 'clipboard-pen-line', ver: <Plan {...p} /> },
  ];
  return (
    <Marco d={d} recargar={recargar} pie={
      <BarraAcciones etiqueta="Acciones de la consulta" estado={{ tono: e.estado.tono, txt: `${nombre} · ${e.estado.txt}` }} nota={<><Tecla>Ctrl</Tecla>+<Tecla>S</Tecla> guarda</>}
        celular={[{ txt: 'Guardar borrador', ico: 'save', fn: () => void e.guardar() }, { txt: 'Descartar consulta', ico: 'trash-2', danger: true, fn: () => void e.descartar() }]}>
        <Boton variante="danger-ghost" icono="trash-2" disabled={e.ocupado} onClick={() => void e.descartar()}>Descartar</Boton>
        <Boton icono="save" disabled={e.ocupado} onClick={() => void e.guardar()}>Guardar</Boton>
        <Boton variante="primary" icono="circle-check" disabled={e.ocupado} onClick={() => void e.finalizar()}>Finalizar consulta</Boton>
      </BarraAcciones>}>
      {secciones.map((s) => <Tarjeta key={s.titulo}><SeccionPanel titulo={s.titulo} icono={s.icono} extra={s.extra} className="gap-4">{s.ver}</SeccionPanel></Tarjeta>)}
      <Documentos id={d.detalle.consulta.id} dx={e.f.dx} cie={e.f.cie} meds={e.f.meds} alDia={e.alDia} />
      <Datalists />
    </Marco>
  );
}

function Finalizada({ d, recargar }: P) {
  const c = d.detalle.consulta, cerrada = c.estado === 'cerrada';
  const [ocupado, setOcupado] = useState(false);
  const imprimir = async () => {
    setOcupado(true);
    try { await pdf(d.expediente.paciente.id, c.id); } catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  return (
    <Marco d={d} recargar={recargar} acciones={cerrada && <>
      <Boton variante="primary" icono="printer" ocupado={ocupado} onClick={() => void imprimir()}>Imprimir</Boton>
      {d.expediente.puede.editar && <BotonEnlace icono="message-square-plus" href={rutaExp(c.historia_clinica_id, { consulta: c.id })}>Agregar adenda</BotonEnlace>}
    </>}>
      <Aviso tono={cerrada ? 'ok' : 'info'} titulo={cerrada ? 'Consulta finalizada' : 'Solo lectura'}>
        {cerrada ? `La firmó ${c.medico_nombre || 'su médico'}${c.cerrada_en ? ` el ${fechaHora(c.cerrada_en).replace(/\.$/, '')}` : ''}. Para corregir algo, agrega una adenda.` : 'Tu usuario puede ver esta consulta, pero no escribir en ella.'}
      </Aviso>
      <Tarjeta><Lectura c={c} meds={cerrada ? d.detalle.tratamientos : c.tratamientos_borrador} adendas={d.detalle.adendas} /></Tarjeta>
      {cerrada && <Documentos id={c.id} dx={c.diagnostico_nombre ?? ''} cie={c.diagnostico_cie10 ?? ''} meds={d.detalle.tratamientos} />}
    </Marco>
  );
}
