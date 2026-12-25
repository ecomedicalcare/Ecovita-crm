import { Boton, Cargando, Icono, Modal, Vacio } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { useConsulta } from '@/lib/consulta';
import { claveHistorial, historial } from './api';
import { TITULO_SEC } from './navegar';

/**
 * Historial de una sección (evaluacion-2c parte 2): cada guardado que la cambió (campo, antes → después, quién y cuándo),
 * más las firmas y reaperturas de la evaluación con su motivo.
 */
const TIPO: Record<string, [string, string, Tono]> = {
  cambio: ['pencil', 'Cambios', 'info'], firma: ['signature', 'Firmada', 'ok'], reapertura: ['lock-open', 'Reabierta', 'aviso'],
};
const campo = (c: string) => c.replace(/^(sv|ef|est|ant|antfam|epi|vac|gineco|lab|aut)_/, '').replace(/_/g, ' ').replace(/^pruebas\./, '');

export function Historial({ id, sec, cerrar }: { id: number; sec: string; cerrar: () => void }) {
  const k = claveHistorial(id, sec);
  const { datos, error, recargar } = useConsulta(k, () => historial(k));
  return (
    <Modal abierto onCerrar={cerrar} titulo={`Historial · ${TITULO_SEC[sec] ?? sec}`} icono="history" subtitulo="Cambios de esta sección, firmas y reaperturas">
      {error ? <Vacio icono="triangle-alert" error titulo="No se pudo cargar el historial" detalle={String(error)} extra={<Boton variante="ghost" icono="rotate-ccw" onClick={() => void recargar()}>Reintentar</Boton>} />
        : !datos ? <Cargando n={2} />
          : !datos.length ? <Vacio icono="history" titulo="Sin cambios registrados" detalle="Aquí verás quién cambió cada dato y cuándo." />
            : <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0">{datos.map((v) => {
              const [ico, t, tono] = TIPO[v.tipo] ?? TIPO.cambio!;
              return (
                <li key={v.id} className="flex min-w-0 gap-4 border-b border-border pb-4 last:border-b-0 last:pb-0">
                  <CajaIcono icono={ico} tono={tono} />
                  <div className="grid min-w-0 flex-1 gap-2 text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><b className="font-semibold">{t}{v.tipo === 'cambio' && v.seccion !== sec && ` · ${TITULO_SEC[v.seccion]}`}</b>
                      <span className="text-xs text-muted-foreground">{v.fecha} · {v.usuario}</span></div>
                    {v.nota && <p className="m-0 break-words">«{v.nota}»</p>}
                    {v.cambios.length > 0 && <dl className="m-0 grid grid-cols-1 gap-2">{v.cambios.map((c, i) => <div key={i} className="grid gap-1">
                      <dt className="text-xs text-muted-foreground first-letter:uppercase">{campo(c.campo)}</dt>
                      <dd className="m-0 flex min-w-0 flex-wrap items-center gap-2 [&>svg]:size-3.5"><span className="min-w-0 break-words text-muted-foreground line-through">{c.antes}</span><Icono n="arrow-right" /><span className="min-w-0 font-medium break-words">{c.despues}</span></dd></div>)}</dl>}
                  </div>
                </li>);
            })}</ol>}
    </Modal>
  );
}
