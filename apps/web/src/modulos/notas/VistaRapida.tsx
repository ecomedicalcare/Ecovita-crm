import { Link } from 'react-router-dom';
import { SECCIONES_SOAP, svDe, type NotaFila, type OpcionesNotas } from '@ecovita/shared';
import { Boton, BotonEnlace, Cargando, Icono, Panel, SignosVitales, Vacio, fecha } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { anular, eliminar } from './acciones';
import { APOYO } from './clases';
import { Adendas, Anulada, InsigniaEstado, InsigniaEvol, TextoSoap, fechaHoraNota } from './Piezas';
import { doctor } from './util';

/** Vista rápida: la nota completa en un panel (SOAP, signos, próximo control, adendas y médico) con sus acciones. */
export function VistaRapida({ nota, op, cerrar, listo }: { nota: NotaFila | null; op: OpcionesNotas; cerrar: () => void; listo: () => void }) {
  const k = nota ? `/api/notas/detalle?id=${nota.id}` : '';
  const { datos: d, error, recargar } = useConsulta(k, () => api.detalle(nota!.id), { activa: !!nota });
  const n = d?.fila ?? nota, hecho = () => { listo(); cerrar(); }, continuar = n?.estado === 'borrador' && op.perm.crear && !n?.de_control;
  const pie = n && <>
    <BotonEnlace variante="primary" icono={continuar ? 'pencil' : 'eye'} href={api.rutasNotas.nota(n.id)}>{continuar ? 'Continuar' : 'Abrir la nota'}</BotonEnlace>
    {api.conPdf(n) && <Boton variante="ghost" icono="file-text" onClick={() => api.pdf(n.id)}>PDF</Boton>}
    {op.perm.eliminar && n.estado === 'finalizado' && <Boton variante="ghost" icono="ban" onClick={() => void anular(n).then((ok) => ok && hecho())}>Anular</Boton>}
    {op.perm.eliminar && <Boton variante="danger-ghost" icono="trash-2" onClick={() => void eliminar([n.id], n).then((ok) => ok && hecho())}>Papelera</Boton>}
  </>;
  const m = d?.fila.medico, signos = d ? svDe('nota', Object.fromEntries(d.vitales.map((v) => [v.k, v.valor]))) : {};
  return (
    <Panel abierto={!!nota} onCerrar={cerrar} antetitulo={n ? `${n.codigo} · ${fecha(n.fecha)}${n.hora ? ` ${n.hora}` : ''}` : ''} iconoAntetitulo="notebook-pen"
      nombre={n?.paciente.nombre ?? ''} meta={n && <span className="flex flex-wrap items-center gap-2"><InsigniaEstado e={n.estado} /><InsigniaEvol e={n.evolucion} />
        <span>{[n.paciente.edad, n.paciente.documento, n.origen_codigo].filter(Boolean).join(' · ')}</span></span>}
      pie={pie}>
      {error && !d ? <Vacio icono="triangle-alert" error titulo="No se pudo abrir la nota" detalle={error} extra={<Boton variante="ghost" icono="rotate-ccw" onClick={() => void recargar()}>Reintentar</Boton>} />
        : !d ? <Cargando /> : (
        <div className="@container flex min-w-0 flex-col gap-6" role="region" aria-label="Contenido de la nota" tabIndex={0}>
          {d.fila.estado === 'anulado' && <Anulada motivo={d.fila.motivo_anulacion} />}
          {SECCIONES_SOAP.map(([s, t]) => [
            s === 'objetivo' && Object.keys(signos).length > 0 && <SeccionPanel key="vit" titulo="Signos vitales"><SignosVitales signos={signos} edad={d.fila.paciente.edad} /></SeccionPanel>,
            <SeccionPanel key={s} titulo={t}><TextoSoap html={d[s]} /></SeccionPanel>])}
          {d.proximo_control && <p className={APOYO}><Icono n="calendar-clock" /><span>Próximo control: <b className="text-foreground">{fecha(d.proximo_control)}</b></span></p>}
          {d.adendas.length > 0 && <SeccionPanel titulo="Adendas"><Adendas lista={d.adendas} /></SeccionPanel>}
          <SeccionPanel titulo="Médico que firma">{m
            ? <p className="m-0 grid gap-1 text-sm"><b className="font-semibold">{doctor(m)}</b>
              <span className="text-muted-foreground">{[m.especialidad, d.exequatur && `Exequátur ${d.exequatur}`, m.cmd && `CMD ${m.cmd}`].filter(Boolean).join(' · ')}</span>
              {d.fila.firmado_en && <span className="text-muted-foreground">Firmada el {fechaHoraNota(d.fila.firmado_en)}</span>}</p>
            : <p className="m-0 text-sm text-muted-foreground">Sin médico{d.fila.redacto ? `. Redactó: ${d.fila.redacto}` : ''}</p>}</SeccionPanel>
          {d.fila.estudios > 0 && <p className={APOYO}><Icono n="paperclip" /><span>{d.fila.estudios} estudio{d.fila.estudios === 1 ? '' : 's'}: se ven en <Link className="font-medium text-foreground underline underline-offset-3" to={api.rutasNotas.episodio(d.fila)}>todas las notas de {d.fila.origen === 'consulta' ? 'la consulta' : 'la evaluación'}</Link>.</span></p>}
        </div>)}
    </Panel>
  );
}
