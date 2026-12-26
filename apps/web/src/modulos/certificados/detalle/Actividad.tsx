import type { CertActividad } from '@ecovita/shared';
import { Icono, Tarjeta } from '@/kit';
import { dmyHm } from '../util';
import { CAJA, CAJA_TIT, HITO_COLOR, conK } from '../clases';

/** Cada hito: ícono en un círculo de su color y una línea que baja hasta el siguiente. */
const HITO = 'relative flex gap-2 not-last:before:absolute not-last:before:top-8 not-last:before:-bottom-3 not-last:before:left-3.5 not-last:before:w-0.5 not-last:before:bg-border [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:leading-snug [&_b]:text-sm [&_b]:wrap-anywhere [&_small]:text-xs [&_small]:text-muted-foreground';

/** Actividad: envíos (verde WhatsApp · azul correo · rojo error) y ediciones «Editó «campo»» con antes → después. */
const corto = (s: string) => (s.length > 90 ? `${s.slice(0, 89)}…` : s);
export function Actividad({ items }: { items: CertActividad[] }) {
  const env = items.filter((x) => x.t === 'env').length, hist = items.length - env;
  return (
    <Tarjeta como="section" clase={CAJA}>
      <h2 className={CAJA_TIT}><Icono n="history" /> Actividad <small>{hist} edición(es) · {env} envío(s)</small></h2>
      {!items.length ? <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground [&>svg]:size-4"><Icono n="inbox" /> Sin ediciones ni envíos registrados.</p> : (
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {items.map((a, i) => a.t === 'env' ? (
            <li key={i} className={HITO} style={conK(a.ok ? (a.canal === 'whatsapp' ? HITO_COLOR.whatsapp : HITO_COLOR.correo) : HITO_COLOR.error)}>
              <span className="grid size-8 flex-none place-items-center rounded-full bg-k/13 text-k [&>svg]:size-4"><Icono n={a.ok ? (a.canal === 'whatsapp' ? 'message-circle' : 'mail') : 'circle-alert'} /></span>
              <div><b>{a.ok ? 'Enviado' : 'No se pudo enviar'} por {a.canal === 'whatsapp' ? 'WhatsApp' : 'correo'} a {a.destino}</b>
                <small>{dmyHm(a.fecha)} · {a.usuario}{!a.ok && a.detalle ? ` · ${a.detalle}` : ''}</small></div>
            </li>
          ) : (
            <li key={i} className={HITO} style={conK(HITO_COLOR.edicion)}>
              <span className="grid size-8 flex-none place-items-center rounded-full bg-k/13 text-k [&>svg]:size-4"><Icono n="pencil" /></span>
              <div><b>Editó «{a.campo}»</b><small>{dmyHm(a.fecha)} · {a.usuario}</small>
                <span className="mt-1 flex flex-col gap-1 text-xs [&>*]:block [&>*]:rounded-md [&>*]:px-2 [&>*]:py-1 [&>*]:no-underline [&>*]:wrap-anywhere [&>del]:bg-destructive/8 [&>del]:text-destructive-texto [&>ins]:bg-ok/8 [&>ins]:text-ok-texto"><del><b aria-hidden="true">− </b>{corto(a.antes) || '—'}</del><ins><b aria-hidden="true">+ </b>{corto(a.despues) || '—'}</ins></span></div>
            </li>
          ))}
        </ol>
      )}
    </Tarjeta>
  );
}
