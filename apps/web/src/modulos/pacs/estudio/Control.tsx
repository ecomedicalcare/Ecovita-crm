import type { ArchivoPacs, EstudioPacs } from '@ecovita/shared';
import { Icono, fecha } from '@/kit';
import { nombreMed } from '../comun/piezas';

/**
 * Control del estudio (PacsControl · RONDA 20): lista de verificación antes de informar — imágenes, resolución (lado
 * menor < 600 px = baja), solicitante, indicación, radiólogo e informe — con el anillo de avance, el peso total, los
 * collages y el vencimiento de las imágenes. Se recalcula al subir, eliminar o escribir en «Referencia».
 */
type K = 'ok' | 'warn' | 'pend';
const MIN_PX = 600, ICO: Record<K, string> = { ok: 'circle-check', warn: 'circle-alert', pend: 'circle-dashed' };
const pl = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function Control({ e, archivos, sol, ind }: { e: EstudioPacs; archivos: ArchivoPacs[]; sol: string; ind: string }) {
  const imgs = archivos.filter((a) => a.es_imagen && !a.es_collage), docs = archivos.filter((a) => !a.es_imagen), cols = archivos.filter((a) => a.es_collage);
  const med = imgs.filter((a) => (a.ancho ?? 0) > 0), lado = (a: ArchivoPacs) => Math.min(a.ancho ?? 0, a.alto ?? 0);
  const menor = med.reduce<ArchivoPacs | null>((m, a) => (!m || lado(a) < lado(m) ? a : m), null), bajas = med.filter((a) => lado(a) < MIN_PX).length;
  const inf = e.informe, items: [K, string, string][] = [
    imgs.length ? ['ok', 'Imágenes cargadas', pl(imgs.length, 'imagen', 'imágenes') + (docs.length ? ` · ${pl(docs.length, 'PDF', 'PDF')}` : '')]
      : docs.length ? ['warn', 'Imágenes cargadas', `Solo hay ${pl(docs.length, 'documento PDF', 'documentos PDF')}`]
      : e.imagenes ? ['warn', 'Imágenes cargadas', `${pl(e.imagenes, 'imagen', 'imágenes')} sin archivo: vuelve a subirlas`] : ['pend', 'Imágenes cargadas', 'Todavía no hay imágenes: súbelas en «Cargar imágenes».'],
    !imgs.length ? ['pend', 'Resolución', 'Se revisa al subir las imágenes.'] : !menor ? ['pend', 'Resolución', 'Sin medidas de las imágenes.']
      : bajas ? ['warn', 'Resolución', `${pl(bajas, 'imagen', 'imágenes')} de menos de ${MIN_PX} px (la menor: ${menor.ancho} × ${menor.alto})`]
      : ['ok', 'Resolución', `Buena · la más pequeña mide ${menor.ancho} × ${menor.alto} px`],
    sol ? ['ok', 'Médico solicitante', sol] : ['warn', 'Médico solicitante', 'Sin registrar (se escribe en «Referencia»).'],
    ind ? ['ok', 'Indicación clínica', ind.length > 80 ? `${ind.slice(0, 78)}…` : ind] : ['warn', 'Indicación clínica', 'Sin registrar: ayuda al radiólogo y a la IA.'],
    e.interpreta ? ['ok', 'Radiólogo asignado', nombreMed(e.interpreta.nombre, e.interpreta.sexo)] : ['warn', 'Radiólogo asignado', 'Sin asignar.'],
    inf?.estado === 'final' ? ['ok', 'Informe', `Firmado${inf.version > 1 ? ` · versión ${inf.version}` : ''}`]
      : inf?.estado === 'corregido' ? ['warn', 'Informe', 'En corrección: falta volver a firmarlo.']
      : inf ? ['warn', 'Informe', inf.conclusion ? 'Borrador listo para revisar y firmar.' : 'Borrador sin impresión diagnóstica.'] : ['pend', 'Informe', 'Pendiente.'],
  ];
  const hechos = items.filter((x) => x[0] === 'ok').length, faltan = items.length - hechos, peso = archivos.reduce((t, a) => t + a.bytes, 0);
  return (
    <section className="ck-card px-sec px-ctl" aria-labelledby="pxCtlT">
      <h2 className="px-sec__t" id="pxCtlT"><Icono n="list-checks" /> Control del estudio
        <span className={`ck-ring px-ctl__ring${faltan ? '' : ' is-ok'}`} style={{ ['--ck-p' as string]: Math.round((hechos / items.length) * 100) }} role="img" aria-label={`${hechos} de ${items.length} puntos en orden`}><b>{hechos}/{items.length}</b></span></h2>
      <p className="ck-muted px-ctl__sub">{!faltan ? 'Todo en orden: el estudio está completo.' : faltan === 1 ? 'Falta 1 punto por revisar.' : `Faltan ${faltan} puntos por revisar.`}</p>
      <ul className="px-ctl__list">{items.map(([k, t, d]) => <li key={t} className={`px-ctl__i is-${k}`}><span className="px-ctl__ico"><Icono n={ICO[k]} /></span><div><b>{t}</b><small>{d}</small></div></li>)}</ul>
      <div className="px-ctl__foot">
        <span><Icono n="images" /> {archivos.length ? `${pl(archivos.length, 'archivo', 'archivos')} · ${fmtBytes(peso)}` : 'Sin archivos'}</span>
        {cols.length > 0 && <span><Icono n="layout-grid" /> {pl(cols.length, 'collage', 'collages')}</span>}
        {e.expira && <span><Icono n="calendar-clock" /> Imágenes hasta {fecha(e.expira)}</span>}
      </div>
    </section>
  );
}
