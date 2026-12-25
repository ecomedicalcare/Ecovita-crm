import { Fragment, useMemo, useState } from 'react';
import { DENOMINACIONES, contarEfectivo, diferenciaCaja, type EstadoCaja } from '@ecovita/shared';
import { Boton, Campo, CampoArea, CampoNumero, Modal, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { PARES, SUB } from '../clases';

/**
 * Cerrar el turno: contar el efectivo billete por billete (o escribir el total) y compararlo en vivo con lo esperado
 * (fondo + efectivo cobrado + entradas − salidas de la caja). Si la diferencia pasa de la tolerada, pide explicar qué pasó en las notas.
 */
/** ag-2: el turno propio (con lo esperado a la vista) o el de otra persona / en revisión (`ajeno`: el supervisor cuenta sin ver lo esperado). */
type Turno = { id?: number; numero: string; fondo: number; esperado?: number | null; vivo?: { efectivo: number; entradas?: number; salidas?: number; extranjero?: Record<string, number> } };
export function ModalCierre({ c, ajustes, onCerrar, ajeno = false }: { c: Turno; ajustes: EstadoCaja['ajustes']; onCerrar: (ok: boolean) => void; ajeno?: boolean }) {
  const [conteo, setConteo] = useState<Record<string, string>>({}), [total, setTotal] = useState(''), [notas, setNotas] = useState(''), [oc, setOc] = useState(false);
  const [rUser, setRUser] = useState(''), [rClave, setRClave] = useState(''), [reconteo, setReconteo] = useState(false);
  const contado = useMemo(() => ajustes.conteo ? contarEfectivo(conteo) : Number(total) || 0, [conteo, total, ajustes.conteo]);
  const ciego = ajeno || c.esperado == null, dif = ciego ? 0 : diferenciaCaja(contado, c.esperado!), fuera = Math.abs(dif) > ajustes.tolerada, falta = fuera && notas.trim().length < 5;
  const enviar = async () => {
    if (falta) return;
    setOc(true);
    try {
      const id = ajeno ? c.id : undefined, rec = rUser.trim() ? { recibe_usuario: rUser.trim(), recibe_clave: rClave } : {};
      const r = await api.cerrarCaja(ajustes.conteo ? { id, conteo: Object.fromEntries(DENOMINACIONES.map((d) => [String(d), Number(conteo[d]) || 0])), notas, ...rec } : { id, contado, notas, ...rec });
      // ag-2c §4.7: en el cierre ciego, el primer conteo que no cuadra pide contar otra vez (sin decir cuánto)
      if (r.reconteo) { toast('warn', r.mensaje); setReconteo(true); setConteo({}); setTotal(''); return; }
      toast('ok', r.mensaje); onCerrar(true);
    } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={`${ajeno ? 'Contar y cerrar' : 'Cerrar caja'} ${c.numero}`} subtitulo="Cuenta el efectivo que hay en la caja" icono="lock" tamano="lg"
      onSubmit={(e) => { e.preventDefault(); void enviar(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="lock" ocupado={oc} disabled={oc || falta} onClick={() => void enviar()}>Cerrar el turno</Boton></>}>
      <div className="grid grid-cols-1 items-start gap-x-6 gap-y-4 md:grid-cols-vt-cierre">
        {ajustes.conteo ? <div className="grid grid-cols-1 gap-x-4 gap-y-2 xs:grid-cols-2">{DENOMINACIONES.map((d) => (
          <label key={d} className="grid grid-cols-vt-billete items-center gap-x-2 text-sm"><span>{d >= 50 ? 'Billete' : 'Moneda'} <b>{d.toLocaleString('es-DO')}</b>
            <small className="block text-xs text-muted-foreground tabular-nums">{api.dinero(d * (Number(conteo[d]) || 0))}</small></span>
            <Input type="number" min={0} step={1} inputMode="numeric" value={conteo[d] ?? ''} placeholder="0" aria-label={`Cantidad de ${d}`} className="text-right tabular-nums"
              onChange={(e) => setConteo((x) => ({ ...x, [d]: e.target.value }))} /></label>))}</div>
          : <CampoNumero etiqueta="Efectivo contado" unidad="RD$" decimales min={0} autoFocus valor={total} onCambiar={setTotal} />}
        <dl className={cn(PARES, 'rounded-2xl bg-primary/5 p-4')}>
          <dt>Fondo inicial</dt><dd>{api.dinero(c.fondo)}</dd>
          {!ciego && <><dt>Efectivo cobrado</dt><dd>{api.dinero(c.vivo?.efectivo ?? 0)}</dd>
          {!!c.vivo?.salidas && <><dt>Gastos y depósitos de la caja</dt><dd>−{api.dinero(c.vivo.salidas)}</dd></>}
          {!!c.vivo?.entradas && <><dt>Reposiciones de la caja</dt><dd>+{api.dinero(c.vivo.entradas)}</dd></>}
          {Object.entries(c.vivo?.extranjero ?? {}).filter(([, m]) => m).map(([mon, m]) => <Fragment key={mon}><dt>Efectivo en {mon} (cuéntalo aparte)</dt><dd>{mon} {m.toLocaleString('es-DO', { minimumFractionDigits: 2 })}</dd></Fragment>)}
          <dt><b className="text-foreground">Esperado en caja</b></dt><dd><b>{api.dinero(c.esperado!)}</b></dd></>}
          <dt><b className="text-foreground">Contado</b></dt><dd><b>{api.dinero(contado)}</b></dd>
          {!ciego && <><dt>Diferencia</dt><dd className={cn('font-bold', dif === 0 ? 'text-ok-texto' : fuera ? 'text-destructive-texto' : 'text-aviso-texto')}>{dif === 0 ? 'Cuadra exacto' : `${dif > 0 ? 'Sobran' : 'Faltan'} ${api.dinero(Math.abs(dif))}`}</dd></>}
        </dl>
        {reconteo && <Aviso tono="aviso" className="md:col-span-2">El primer conteo no cuadró: vuelve a contar billete por billete. Si sigue sin cuadrar, explica en las notas.</Aviso>}
        {ciego && <p className={cn(SUB, 'm-0 md:col-span-2')}>Conteo sin ver lo esperado: la diferencia sale al cerrar. Si pasa de lo tolerado ({api.dinero(ajustes.tolerada)}), explica en las notas y queda por aprobar.</p>}
        <CampoArea className="md:col-span-2" etiqueta={`Notas del cierre${fuera ? ' (obligatorias: la diferencia pasa de lo tolerado)' : ''}`} obligatorio={fuera} rows={2} maxLength={500} value={notas}
          onChange={(e) => setNotas(e.target.value)} placeholder="Observaciones del turno" error={falta && notas ? 'Escribe al menos 5 letras para explicar la diferencia.' : undefined} />
        {/* ag-2b §4.1 (Carlos): quien recibe el dinero lo confirma con su usuario y contraseña; queda en el cierre y en el impreso */}
        <fieldset className="m-0 grid min-w-0 grid-cols-1 gap-4 border-0 p-0 sm:grid-cols-2 md:col-span-2"><legend className="mb-2 p-0 text-sm font-semibold">Recibe el dinero (opcional)</legend>
          <Campo etiqueta="Usuario de quien recibe" autoComplete="off" maxLength={80} value={rUser} onChange={(e) => setRUser(e.target.value)} ayuda="No puede ser el mismo cajero." />
          <Campo etiqueta="Su contraseña" type="password" autoComplete="off" maxLength={120} value={rClave} onChange={(e) => setRClave(e.target.value)} /></fieldset>
      </div>
    </Modal>
  );
}
