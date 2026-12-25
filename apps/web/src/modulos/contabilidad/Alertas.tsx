import { useState } from 'react';
import type { AlertaCtb } from '@ecovita/shared';
import { Boton, BotonEnlace, BotonIcono, Icono, Tarjeta, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { ACCIONES, NOTA, RENGLONES, TITULO } from '../tesoreria/clases';
import * as api from './api';
import { CUENTA } from './clases';

/**
 * Contabilidad › Resumen › Alertas (fin-8c): lo que pide atención hoy, de lo más grave a lo menos,
 * cada una con «Ver» (donde se arregla) y «Descartar» (vuelve si el problema reaparece). Facturas sin asiento llevan
 * «Contabilizar». Lo descartado se ve aparte.
 */
const SEV: Record<AlertaCtb['severidad'], [string, string, string]> = {
  danger: ['octagon-alert', 'Crítica', 'border-destructive/40 [&>svg]:text-destructive-texto'],
  warn: ['triangle-alert', 'Atención', 'border-aviso/40 [&>svg]:text-aviso-texto'],
  info: ['info', 'Aviso', 'border-border [&>svg]:text-primary'],
};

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
    const [ic, t, cls] = SEV[a.severidad];
    return (
      <li key={a.clave} className={cn('flex min-w-0 flex-wrap items-center gap-2 rounded-md border p-4 text-sm [&>svg]:size-5 [&>svg]:flex-none', cls, a.descartada && 'opacity-60')}>
        <Icono n={ic} /><span className="sr-only">{t}:</span>
        <span className="min-w-0 flex-1">{a.mensaje}</span>
        <span className={ACCIONES}>
          {a.accion === 'contabilizar' && puede('puede_crear_contabilidad') && <Boton variante="primary" tamano="sm" icono="book-check" ocupado={ocupado === a.clave}
            onClick={() => void (async () => { if ((await confirmar({ title: '¿Contabilizar las facturas pendientes?', text: a.mensaje, icon: 'question', confirmButtonText: 'Contabilizar' })).isConfirmed) await hacer(a.clave, api.contabilizarVentas); })()}>Contabilizar</Boton>}
          <BotonEnlace variante="ghost" tamano="sm" href={a.ruta}>Ver <Icono n="arrow-right" /></BotonEnlace>
          {!a.descartada && <BotonIcono icono="check" etiqueta="Descartar" disabled={!!ocupado} onClick={() => void hacer(`d:${a.clave}`, () => api.descartarAlerta(a.clave))} />}
        </span>
      </li>);
  };
  return (
    <Tarjeta aria-labelledby="ctb-al-t">
      <h2 className={TITULO} id="ctb-al-t"><Icono n="bell" /> Alertas contables <small className={CUENTA}>{vivas.length ? `${vivas.length} pendiente${vivas.length > 1 ? 's' : ''}` : 'sin pendientes'}</small></h2>
      {vivas.length ? <ul className={RENGLONES}>{vivas.map(fila)}</ul> : <p className={NOTA}><Icono n="circle-check" /> Todo en orden: sin períodos vencidos, saldos negativos ni facturas sin asiento.</p>}
      {des.length > 0 && <>
        <Boton variante="ghost" tamano="sm" icono={verDes ? 'chevron-up' : 'chevron-down'} aria-expanded={verDes} onClick={() => setVerDes(!verDes)} className="self-start">{verDes ? 'Ocultar' : 'Ver'} descartadas ({des.length})</Boton>
        {verDes && <ul className={RENGLONES}>{des.map(fila)}</ul>}
      </>}
    </Tarjeta>
  );
}
