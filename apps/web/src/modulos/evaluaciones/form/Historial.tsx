import { SECCIONES_EVAL } from '@ecovita/shared';
import { Icono, Modal, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveHistorial, historial } from './api';

/**
 * Historial de una sección (evaluacion-2c parte 2): cada guardado que la cambió (campo, antes → después, quién y cuándo),
 * más las firmas y reaperturas de la evaluación con su motivo.
 */
const TITULO = Object.fromEntries(SECCIONES_EVAL.map(([id, t]) => [id, t]));
const TIPO: Record<string, [string, string, string]> = {
  cambio: ['pencil', 'Cambios', 'info'], firma: ['signature', 'Firmada', 'ok'], reapertura: ['lock-open', 'Reabierta', 'warn'],
};
const campo = (c: string) => c.replace(/^(sv|ef|est|ant|antfam|epi|vac|gineco|lab|aut)_/, '').replace(/_/g, ' ').replace(/^pruebas\./, '');

export function Historial({ id, sec, cerrar }: { id: number; sec: string; cerrar: () => void }) {
  const k = claveHistorial(id, sec);
  const { datos, error } = useConsulta(k, () => historial(k));
  return (
    <Modal abierto onCerrar={cerrar} titulo={`Historial · ${TITULO[sec] ?? sec}`} icono="history" subtitulo="Cambios de esta sección, firmas y reaperturas">
      {error ? <Vacio icono="triangle-alert" error titulo="No se pudo cargar el historial" detalle={String(error)} />
        : !datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : !datos.length ? <Vacio icono="history" titulo="Sin cambios registrados" detalle="El historial empieza a contar desde esta versión de Ecognia." />
            : <ol className="ev-hist">{datos.map((v) => {
              const [ico, t, tono] = TIPO[v.tipo] ?? TIPO.cambio!;
              return (
                <li key={v.id} className={`ev-hist__i is-${v.tipo}`}>
                  <span className={`ev-hist__dot ck-tag--${tono}`}><Icono n={ico} /></span>
                  <div className="ev-hist__c">
                    <span className="ev-hist__cab"><b>{t}</b>{v.tipo === 'cambio' && v.seccion !== sec && <em> · {TITULO[v.seccion]}</em>}<small>{v.fecha} · {v.usuario}</small></span>
                    {v.nota && <p className="ev-hist__nota">«{v.nota}»</p>}
                    {v.cambios.length > 0 && <ul>{v.cambios.map((c, i) => <li key={i}><span className="ev-hist__k">{campo(c.campo)}</span>
                      <span className="ev-hist__a">{c.antes}</span><Icono n="arrow-right" /><span className="ev-hist__d">{c.despues}</span></li>)}</ul>}
                  </div>
                </li>);
            })}</ol>}
    </Modal>
  );
}
