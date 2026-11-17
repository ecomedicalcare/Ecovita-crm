import type { CertActividad } from '@ecovita/shared';
import { Icono } from '@/kit';
import { dmyHm } from '../util';

/** Actividad: envíos (verde WhatsApp · azul correo · rojo error) y ediciones «Editó «campo»» con antes → después. */
const corto = (s: string) => (s.length > 90 ? `${s.slice(0, 89)}…` : s);
export function Actividad({ items }: { items: CertActividad[] }) {
  const env = items.filter((x) => x.t === 'env').length, hist = items.length - env;
  return (
    <section className="ck-card cx-box">
      <h2 className="cx-box__t"><Icono n="history" /> Actividad <small>{hist} edición(es) · {env} envío(s)</small></h2>
      {!items.length ? <p className="ck-muted cx-vacio"><Icono n="inbox" /> Sin ediciones ni envíos registrados.</p> : (
        <ol className="cx-timeline">
          {items.map((a, i) => a.t === 'env' ? (
            <li key={i} style={{ ['--k' as string]: a.ok ? (a.canal === 'whatsapp' ? '#16a34a' : '#0284c7') : '#dc2626' }}>
              <span className="cx-timeline__ico"><Icono n={a.ok ? (a.canal === 'whatsapp' ? 'message-circle' : 'mail') : 'circle-alert'} /></span>
              <div><b>{a.ok ? 'Enviado' : 'No se pudo enviar'} por {a.canal === 'whatsapp' ? 'WhatsApp' : 'correo'} a {a.destino}</b>
                <small>{dmyHm(a.fecha)} · {a.usuario}{!a.ok && a.detalle ? ` · ${a.detalle}` : ''}</small></div>
            </li>
          ) : (
            <li key={i} style={{ ['--k' as string]: '#7c3aed' }}>
              <span className="cx-timeline__ico"><Icono n="pencil" /></span>
              <div><b>Editó «{a.campo}»</b><small>{dmyHm(a.fecha)} · {a.usuario}</small>
                <span className="cx-diff"><del>{corto(a.antes) || '—'}</del><ins>{corto(a.despues) || '—'}</ins></span></div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
