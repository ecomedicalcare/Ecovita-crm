import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { AlertaCtb } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Contabilidad › Resumen › Alertas (fin-8c; modo «alertas» del CRM): lo que pide atención hoy, de lo más grave a lo menos,
 * cada una con «Ver» (donde se arregla) y «Descartar» (vuelve si el problema reaparece). Facturas sin asiento llevan
 * «Contabilizar». Lo descartado se ve aparte.
 */
const SEV: Record<AlertaCtb['severidad'], [string, string]> = { danger: ['octagon-alert', 'Crítica'], warn: ['triangle-alert', 'Atención'], info: ['info', 'Aviso'] };

export function Alertas() {
  const { puede } = useAuth(), [verDes, setVerDes] = useState(false), [ocupado, setOcupado] = useState('');
  const { datos, recargar } = useConsulta('/api/contabilidad/alertas', api.alertas, { mantener: true });
  if (!datos) return null;
  const vivas = datos.filter((a) => !a.descartada), des = datos.filter((a) => a.descartada);
  const hacer = async (k: string, f: () => Promise<{ mensaje: string }>) => {
    setOcupado(k);
    try { toast('ok', (await f()).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); }
  };
  const fila = (a: AlertaCtb) => {
    const [ic, t] = SEV[a.severidad];
    return (
      <li key={a.clave} className={`ctb-al is-${a.severidad}${a.descartada ? ' is-des' : ''}`}>
        <span className="ctb-al__ico" title={t}><Icono n={ic} /></span>
        <span className="ctb-al__t">{a.mensaje}</span>
        <span className="ctb-al__acc">
          {a.accion === 'contabilizar' && puede('puede_crear_contabilidad') && <Boton variante="primary" tamano="sm" icono="book-check" ocupado={ocupado === a.clave}
            onClick={() => void hacer(a.clave, api.contabilizarVentas)}>Contabilizar</Boton>}
          <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={a.ruta}>Ver <Icono n="arrow-right" /></Link>
          {!a.descartada && <BotonIcono icono="check" etiqueta="Descartar" disabled={!!ocupado} onClick={() => void hacer(`d:${a.clave}`, () => api.descartarAlerta(a.clave))} />}
        </span>
      </li>);
  };
  return (
    <section className="ck-card ctb-card" aria-labelledby="ctb-al-t">
      <h2 className="ts-h2" id="ctb-al-t"><Icono n="bell" /> Alertas contables {vivas.length ? <small className="ctb-cuenta">{vivas.length} pendiente{vivas.length > 1 ? 's' : ''}</small> : <small className="ctb-cuenta is-ok">sin pendientes</small>}</h2>
      {vivas.length ? <ul className="ctb-als">{vivas.map(fila)}</ul> : <p className="ck-hint"><Icono n="circle-check" /> Todo en orden: sin períodos vencidos, saldos negativos ni facturas sin asiento.</p>}
      {des.length > 0 && <>
        <button type="button" className="ctb-al__mas" aria-expanded={verDes} onClick={() => setVerDes(!verDes)}><Icono n={verDes ? 'chevron-up' : 'chevron-down'} /> {verDes ? 'Ocultar' : 'Ver'} descartadas ({des.length})</button>
        {verDes && <ul className="ctb-als">{des.map(fila)}</ul>}
      </>}
    </section>
  );
}
