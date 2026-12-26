import type { FilaPacs, OpcionesPacs } from '@ecovita/shared';
import { LADO_PACS, MODALIDAD_PACS } from '@ecovita/shared';
import { Boton, BotonEnlace, EstadoCarga, fecha, fechaHora, Icono, nf, Panel, plural } from '@/kit';
import { Pares, SeccionPanel } from '@/components/ecognia/Bloques';
import * as api from '../api';
import { useConsulta } from '@/lib/consulta';
import { CAJA_TEXTO, SUB } from '../comun/clases';
import { ImagenPrivada, TagEstado, cedula, nombreMed, nombrePac } from '../comun/piezas';
import * as pdf from '../pdf';
import { abrirEnvio } from '../envio/host';

/**
 * Vista rápida del estudio: panel lateral sin salir de la lista con imágenes (8), datos, la impresión diagnóstica y
 * quién firmó; abre el visor (la acción principal), el informe, el PDF, el envío o la historia del paciente.
 */
export function VistaRapida({ fila, op, onCerrar, historia }: { fila: FilaPacs | null; op: OpcionesPacs; onCerrar: () => void; historia: (f: FilaPacs) => void }) {
  const k = fila ? api.claveEstudio(fila.id) : '';
  const q = useConsulta(k, () => api.estudio(k), { activa: !!fila });
  const e = q.datos, m = MODALIDAD_PACS[fila?.modalidad ?? 'OTR'];
  const inf = e?.informe, fin = inf?.estado === 'final', imgs = (e?.archivos ?? []).filter((a) => a.es_imagen);
  const puedeInf = op.perm.informar && fila?.estado !== 'cancelado';
  const pie = fila && <>
    <BotonEnlace variante="primary" icono="monitor" href={api.rutas.ver(fila.id)}>Abrir visor</BotonEnlace>
    {puedeInf && <BotonEnlace variante="ghost" icono={inf ? 'file-text' : 'signature'} href={api.rutas.informe(fila.id)}>{inf ? 'Informe' : 'Crear informe'}</BotonEnlace>}
    {inf && <Boton variante="ghost" icono="file-text" onClick={() => pdf.verPdf(fila.id)}>Ver PDF</Boton>}
    {fin && op.perm.informar && <Boton variante="ghost" icono="send" onClick={() => abrirEnvio(fila.id)}>Enviar informe</Boton>}
    <Boton variante="ghost" icono="history" onClick={() => historia(fila)}>Historial{fila.hist && fila.hist.total > 1 ? ` (${nf(fila.hist.total)})` : ''}</Boton>
  </>;
  const sexo = e?.paciente.sexo === 'F' || e?.paciente.sexo === 'M' ? e.paciente.sexo : '—';
  return (
    <Panel abierto={!!fila} onCerrar={onCerrar} antetitulo={`${fila?.modalidad ?? ''} · ${m.l}`} iconoAntetitulo={m.ico}
      nombre={fila ? nombrePac(fila.paciente) : 'Estudio'} pie={pie}
      meta={fila && <><span><Icono n="hash" /> {fila.numero}</span><span><Icono n="calendar" /> {fecha(fila.solicitado)}</span><TagEstado e={fila.estado} /></>}>
      <EstadoCarga q={{ cargando: !e && !q.error, error: q.error ? String(q.error) : null, recargar: q.recargar }}>
        {e && <div className="grid gap-6">
          <SeccionPanel titulo={`Imágenes${imgs.length ? ` · ${nf(imgs.length)}` : ''}`} icono="images">
            {imgs.length
              ? <div className="grid grid-cols-4 gap-2">
                {imgs.slice(0, 8).map((a) => <span key={a.id} className="grid aspect-square place-items-center overflow-hidden rounded-md bg-visor [&_img]:size-full [&_img]:object-cover" title={a.nombre}><ImagenPrivada id={a.id} /></span>)}
                {imgs.length > 8 && <span className="grid aspect-square place-items-center rounded-md bg-visor font-bold text-visor-texto">+{nf(imgs.length - 8)}</span>}
              </div>
              : <p className="m-0 text-sm text-muted-foreground">{e.imagenes ? `${plural(e.imagenes, 'imagen', 'imágenes')}: se ven en el visor.` : 'Todavía no hay imágenes.'}</p>}
          </SeccionPanel>
          <SeccionPanel titulo="Datos" icono="file-text">
            <Pares items={[
              { clave: 'Tipo de estudio', valor: `${e.tipo}${e.region ? ` · ${e.region}` : ''}${e.lado ? ` · lado ${LADO_PACS[e.lado].l.toLowerCase()}` : ''}`, fuerte: true },
              { clave: 'Cédula', valor: cedula(e.paciente.cedula) || '—' },
              { clave: 'Edad · sexo', valor: `${e.paciente.edad != null ? `${e.paciente.edad} años` : '—'} · ${sexo}` },
              { clave: 'Solicitante', valor: e.solicitante || '—' },
              { clave: 'Realizado por', valor: e.interpreta ? nombreMed(e.interpreta.nombre, e.interpreta.sexo) : 'Sin asignar' },
            ]} />
            {e.indicacion && <div className="grid gap-2"><span className={SUB}>Indicación clínica</span><p className="m-0 text-sm font-semibold whitespace-pre-wrap break-words">{e.indicacion}</p></div>}
          </SeccionPanel>
          <SeccionPanel titulo={`Informe${inf ? ` · ${fin ? 'firmado' : inf.estado === 'corregido' ? 'en corrección' : 'borrador'}` : ''}`} icono="clipboard-list">
            {!inf ? <p className="m-0 text-sm text-muted-foreground">Pendiente.</p> : <>
              {inf.conclusion ? <p className={CAJA_TEXTO}>{inf.conclusion}</p> : <p className="m-0 text-sm text-muted-foreground">Sin impresión diagnóstica todavía.</p>}
              {inf.firmante && <p className="m-0 flex items-center gap-2 text-sm font-semibold [&>svg]:size-4 [&>svg]:text-ok-texto">
                <Icono n={fin ? 'badge-check' : 'user-round'} /> {nombreMed(inf.firmante, inf.firmante_sexo)}{fin && inf.firmado ? ` · ${fechaHora(inf.firmado)}` : ''}</p>}
            </>}
          </SeccionPanel>
        </div>}
      </EstadoCarga>
    </Panel>
  );
}
