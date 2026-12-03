import { useNavigate } from 'react-router-dom';
import type { DatosDash } from '@ecovita/shared';
import { Boton, Icono, nf } from '@/kit';
import { FalloBloque } from './Estados';
import { oculto } from './usePanel';
import { TARJETA_CAB, TARJETA_ICO, TARJETA_TIT } from './clases';

/**
 * Facturación electrónica (Carlos, 28-nov): cómo van los e-CF ante la DGII. Aceptados, esperando respuesta, en cola,
 * rechazados y sin enviar, el monto aceptado del período y las anulaciones (ANECF) por enviar. Avisa si se está
 * facturando en el ambiente de pruebas o certificación (la DGII no registra esos comprobantes).
 */
const AMB = { pruebas: 'Pruebas', certificacion: 'Certificación', produccion: 'Producción' } as const;

export function BloqueEcf({ d, privado }: { d: DatosDash; privado: boolean }) {
  const ir = useNavigate(), b = d.ecf;
  if (!b) return null;
  if (!b.ok) return <FalloBloque titulo="Facturación electrónica" error={b.error} />;
  const e = b.d, nada = !e.aceptados && !e.rechazados_total && !e.esperando && !e.cola && !e.sin_enviar && !e.anecf;
  if (e.modo === 'papel' && nada) return null; // la clínica todavía factura en papel: no hay nada que mostrar
  const cifras: [string, number, string, string][] = [
    ['Aceptados', e.aceptados, 'circle-check', 'is-ok'], ['Esperando a la DGII', e.esperando, 'hourglass', 'is-info'], ['En cola', e.cola, 'list-checks', 'is-warn'],
    ['Rechazados', e.rechazados_total, 'circle-x', 'is-danger'], ['Sin enviar', e.sin_enviar, 'send', 'is-muted'],
  ];
  return (
    <article className="ck-card dsh-ecf" aria-label="Facturación electrónica">
      <header className={TARJETA_CAB}>
        <span className={TARJETA_ICO}><Icono n="zap" /></span>
        <div className={TARJETA_TIT}><h3>Facturación electrónica (e-CF)</h3>
          <p>Ambiente {AMB[e.ambiente]} · {d.rango.etiqueta}{e.modo === 'papel' ? ' · hoy se factura en papel' : ''}</p></div>
        <Boton variante="ghost" tamano="sm" icono="arrow-right" onClick={() => ir('/ventas')}>Ventas</Boton>
      </header>
      {e.ambiente !== 'produccion' && e.modo === 'electronico' && (
        <p className="dsh-ecf__aviso" role="note"><Icono n="triangle-alert" />Se factura en el ambiente de {AMB[e.ambiente].toLowerCase()}: la DGII valida los comprobantes, pero no los registra.</p>
      )}
      <ul className="dsh-ecf__cifras">
        {cifras.map(([t, v, i, c]) => <li key={t} className={c}><Icono n={i} /><b>{nf(v)}</b><span>{t}</span></li>)}
      </ul>
      <p className="dsh-ecf__pie">
        <span>Aceptado en el período: <b>{oculto(privado, `RD$ ${nf(e.monto_aceptado, 0)}`)}</b>{e.condicionales ? ` · ${nf(e.condicionales)} con condición` : ''}</span>
        {!!e.con_error && <span>{nf(e.con_error)} con error de envío (se reintentan solos)</span>}
        {!!e.atrasados && <span className="is-warn">{nf(e.atrasados)} sin respuesta hace más de 24 h</span>}
        {!!e.anecf && <span>{nf(e.anecf)} anulación(es) ANECF por enviar</span>}
      </p>
    </article>
  );
}
