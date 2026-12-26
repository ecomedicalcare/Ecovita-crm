import { Insignia } from '@/components/ecognia/Insignias';
import { Boton, confirmar, toast } from '@/kit';
import * as api from './api';

/**
 * fin-13f · Crédito aprobado (H8): una empresa, ARS o convenio con crédito aprobado recibe sus informes aunque deba,
 * mientras su deuda no pase el límite. Aprobar usa el «Límite de crédito» del formulario; quitar pide el motivo.
 */
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fd = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
interface Props { id: number; nombre: string; aprobado: boolean; por: string | null; en: string | null; limite: number; saldo: number; puede: boolean; onCambio: () => void }

export function Credito({ id, nombre, aprobado, por, en, limite, saldo, puede, onCambio }: Props) {
  const pedir = async (ap: boolean) => {
    const x = await confirmar({ title: ap ? (aprobado ? 'Cambiar el límite del crédito' : 'Aprobar crédito') : 'Quitar el crédito aprobado', icon: ap ? 'question' : 'warning',
      html: ap ? `<b>${nombre.replace(/[<>&"]/g, '')}</b><br><small>Límite: <b>${limite ? rd(limite) : 'sin límite'}</b> (el del campo «Límite de crédito»). Sus informes se entregan aunque deba, mientras no pase ese límite.</small>`
        : `<b>${nombre.replace(/[<>&"]/g, '')}</b><br><small>Con saldo pendiente, sus informes vuelven a retenerse hasta el pago.</small>`,
      input: 'textarea', inputLabel: 'Motivo (queda en la bitácora)', confirmButtonText: ap ? 'Aprobar' : 'Quitar', confirmButtonColor: ap ? undefined : 'danger',
      inputValidator: (v: string) => (String(v ?? '').trim().length < 5 ? 'Escribe el motivo (al menos 5 letras).' : undefined) });
    if (!x.isConfirmed) return;
    try { toast('ok', (await api.credito(id, ap, limite, String(x.value ?? '').trim())).mensaje); onCambio(); } catch (e) { toast('error', (e as Error).message); }
  };
  const pasa = aprobado && limite > 0 && saldo > limite;
  return (
    <div className="grid min-w-0 gap-2 sm:col-span-full">
      <span className="text-sm font-semibold text-foreground">Crédito aprobado</span>
      <span><Insignia tono={aprobado ? (pasa ? 'peligro' : 'ok') : 'info'} icono={aprobado ? 'badge-check' : 'circle-dashed'}>{aprobado ? (pasa ? 'Aprobado · pasó el límite' : 'Aprobado') : 'Sin aprobar'}</Insignia></span>
      <small className="text-xs text-muted-foreground">{aprobado ? `Por ${por ?? '—'}${en ? ` el ${fd(en)}` : ''} · debe ${rd(saldo)}${limite ? ` de ${rd(limite)}` : ' (sin límite)'}` : 'Con saldo pendiente, sus informes se retienen hasta el pago.'}</small>
      {puede && <div className="flex flex-wrap gap-2"><Boton tamano="sm" icono={aprobado ? 'pencil' : 'badge-check'} onClick={() => void pedir(true)}>{aprobado ? 'Cambiar límite' : 'Aprobar crédito'}</Boton>
        {aprobado && <Boton tamano="sm" variante="ghost" icono="x" onClick={() => void pedir(false)}>Quitar</Boton>}</div>}
    </div>
  );
}
