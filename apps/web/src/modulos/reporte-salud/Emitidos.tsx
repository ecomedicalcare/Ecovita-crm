import { FILTROS_RS0 } from '@ecovita/shared';
import { BotonIcono, Icono, confirmar, nf, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { anular, claveEmitidos, emitidos } from './api';
import { descargarPdfRs } from './pdf/descargar';

/**
 * «Reportes emitidos» (M6): los últimos 50 (de la empresa filtrada o de todas) con su código, modo, evaluados e índice;
 * descargar el PDF firmado, enviarlo a la empresa (M10) o anularlo con motivo (su QR pasa a «anulado»).
 */
export function EmitidosRs({ empresa, titulo, puedeCorreo, enviar }: { empresa: number; titulo: string; puedeCorreo: boolean; enviar: (id: number, codigo: string) => void }) {
  const k = claveEmitidos(empresa);
  const { datos: l } = useConsulta(k, () => emitidos(k));
  if (!l?.length) return null;
  const anularlo = async (id: number, codigo: string) => {
    const r = await confirmar({ title: `¿Anular el reporte ${codigo}?`, icon: 'warning', input: 'text', inputPlaceholder: 'Motivo (queda en la bitácora)', confirmButtonText: 'Anular',
      text: 'Su QR mostrará que fue anulado. No se puede deshacer.', inputValidator: (v: string) => (v.trim().length < 5 ? 'Escribe el motivo (al menos 5 caracteres).' : null) });
    if (!r.isConfirmed) return;
    try { toast('ok', (await anular(id, String(r.value))).mensaje); invalidar(k); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <section className="ck-sec" aria-labelledby="rsEmT">
    <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="file-badge" /></span><h2 id="rsEmT">{titulo}</h2><span className="rs-count">{nf(l.length)}</span></div>
    <div className="ck-lista rs-emitidos">
      <div className="ck-filas" role="table" aria-label="Reportes emitidos">
        <div className="ck-fila ck-fila--cab" role="row"><span role="columnheader">Reporte</span><span role="columnheader">Empresa</span><span role="columnheader">Evaluados</span>
          <span role="columnheader">Índice</span><span role="columnheader">Firma</span><span role="columnheader">Acciones</span></div>
        {l.map((x) => (
          <div key={x.id} className={`ck-fila${x.anulado ? ' is-anulado' : ''}`} role="row">
            <span role="cell"><b className="ck-code">{x.codigo}</b><small className="ck-hint">{x.fecha.split(' ')[0]!.split('-').reverse().join('/')} · {x.modo === 'empresa' ? 'Para la empresa' : 'Interno'}</small></span>
            <span role="cell">{x.empresa ?? 'Varias empresas'}</span>
            <span role="cell">{nf(x.total)}</span>
            <span role="cell">{x.indice ? `${x.indice.valor} · ${x.indice.nivel}` : '—'}</span>
            <span role="cell">{x.anulado ? <span className="ck-tag ck-tag--danger"><Icono n="ban" /> Anulado</span> : x.medico || '—'}</span>
            <span role="cell" className="ck-fila__acts">
              {!x.anulado && <BotonIcono icono="download" etiqueta={`Descargar ${x.codigo}`} onClick={() => void descargarPdfRs(FILTROS_RS0, x.id).catch((e: Error) => toast('error', e.message))} />}
              {!x.anulado && puedeCorreo && x.modo === 'empresa' && <BotonIcono icono="send" etiqueta={`Enviar ${x.codigo} a la empresa`} onClick={() => enviar(x.id, x.codigo)} />}
              {!x.anulado && <BotonIcono icono="ban" tono="danger" etiqueta={`Anular ${x.codigo}`} onClick={() => void anularlo(x.id, x.codigo)} />}
            </span>
          </div>))}
      </div>
    </div>
    </section>
  );
}
