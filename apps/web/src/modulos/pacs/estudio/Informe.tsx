import type { EstudioPacs, OpcionesPacs } from '@ecovita/shared';
import { BotonEnlace, Icono, fechaHora } from '@/kit';
import * as api from '../api';
import { nombreMed } from '../comun/piezas';

/** Resumen del informe radiológico en el visor: impresión diagnóstica, quién firma y cuándo (el informe completo es pacs-3). */
export function InformeResumen({ e, op }: { e: EstudioPacs; op: OpcionesPacs }) {
  const inf = e.informe, fin = inf?.estado === 'final';
  return (
    <section className="ck-card px-sec px-infcard">
      <h2 className="px-sec__t"><Icono n="clipboard-list" /> Informe radiológico</h2>
      {inf && inf.conclusion ? <>
        <span className="ck-lbl">Impresión diagnóstica</span>
        <p className="px-conclu">{inf.conclusion}</p>
        {inf.firmante && <div className={`px-firmante${fin ? ' is-ok' : ''}`}><Icono n={fin ? 'badge-check' : 'user-round'} />
          <div><b>{nombreMed(inf.firmante, inf.firmante_sexo)}</b>{fin && inf.firmado && <small>Firmado el {fechaHora(inf.firmado)}</small>}</div></div>}
      </> : inf ? <p className="ck-muted">El informe está en borrador y todavía no tiene impresión diagnóstica.</p>
        : <div className="ck-empty px-empty-sm"><div className="ck-empty__ico"><Icono n="clipboard-list" /></div><div className="ck-empty__t">Informe pendiente</div>
          <div className="ck-empty__s">Este estudio todavía no tiene informe radiológico.</div>
          {op.perm.informar && e.estado !== 'cancelado' && <BotonEnlace variante="primary" tamano="sm" icono="signature" href={api.rutas.informe(e.id)} target="_blank" rel="noopener">Crear informe</BotonEnlace>}</div>}
    </section>
  );
}

/** Collages guardados y «Crear collage» (el editor llega en pacs-2b; mientras, se abre en el CRM). */
export function Collages({ e, editable }: { e: EstudioPacs; editable: boolean }) {
  const cols = e.archivos.filter((a) => a.es_collage);
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="layout-grid" /> {editable ? 'Collage de imágenes' : 'Collages guardados'}</h2>
      <p className="ck-muted">Une varias imágenes en una lámina para imprimir o adjuntar al correo, con el membrete del centro.</p>
      {cols.length > 0 && <p className="ck-hint"><Icono n="layout-grid" /> {cols.length} collage(s) guardado(s): se ven en el visor.</p>}
      {editable && <BotonEnlace variante="soft" tamano="sm" icono="layout-grid" href={api.rutas.collageCrm(e.id)} target="_blank" rel="noopener">Crear collage</BotonEnlace>}
    </section>
  );
}
