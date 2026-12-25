import { useNavigate } from 'react-router-dom';
import type { DatosDash } from '@ecovita/shared';
import { Boton, Icono, nf, moneyCorto, Tarjeta } from '@/kit';
import { FalloBloque } from './Estados';
import { oculto } from './usePanel';
import { cifraEcf, ECF_AVISO, ECF_CIFRAS, ECF_PIE, TARJETA, TARJETA_CAB, TARJETA_ICO, TARJETA_TIT } from './clases';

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
  const cifras: [string, number, string, Parameters<typeof cifraEcf>[0]][] = [
    ['Aceptados', e.aceptados, 'circle-check', 'ok'], ['Esperando a la DGII', e.esperando, 'hourglass', 'info'], ['En cola', e.cola, 'list-checks', 'warn'],
    ['Rechazados', e.rechazados_total, 'circle-x', 'danger'], ['Sin enviar', e.sin_enviar, 'send', 'muted'],
  ];
  return (
    <Tarjeta libre como="article" clase={TARJETA} aria-label="Facturación electrónica">
      <header className={TARJETA_CAB}>
        <span className={TARJETA_ICO}><Icono n="zap" /></span>
        <div className={TARJETA_TIT}><h3>Facturación electrónica (e-CF)</h3>
          <p>Ambiente {AMB[e.ambiente]} · {d.rango.etiqueta}{e.modo === 'papel' ? ' · hoy se factura en papel' : ''}</p></div>
        <Boton variante="ghost" tamano="sm" icono="arrow-right" onClick={() => ir('/ventas')}>Abrir Ventas</Boton>
      </header>
      {e.ambiente !== 'produccion' && e.modo === 'electronico' && (
        <p className={ECF_AVISO} role="note"><Icono n="triangle-alert" />Se factura en el ambiente de {AMB[e.ambiente].toLowerCase()}: la DGII valida los comprobantes, pero no los registra.</p>
      )}
      <ul className={ECF_CIFRAS}>
        {cifras.map(([t, v, i, c]) => <li key={t} className={cifraEcf(c)}><Icono n={i} /><b>{nf(v)}</b><span>{t}</span></li>)}
      </ul>
      <p className={ECF_PIE}>
        <span>Aceptado en el período: <b>{oculto(privado, moneyCorto(e.monto_aceptado))}</b>{e.condicionales ? ` · ${nf(e.condicionales)} con condición` : ''}</span>
        {!!e.con_error && <span>{nf(e.con_error)} con error de envío (se reintentan solos)</span>}
        {!!e.atrasados && <span className="text-aviso-texto">{nf(e.atrasados)} sin respuesta hace más de 24 h</span>}
        {!!e.anecf && <span>{e.anecf === 1 ? '1 anulación ANECF' : `${nf(e.anecf)} anulaciones ANECF`} por enviar</span>}
      </p>
    </Tarjeta>
  );
}
