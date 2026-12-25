import { useEffect, useState } from 'react';
import { Apilado, Boton, Campo, Icono, Modal, confirmar, toast } from '@/kit';
import { PARES } from '../../ventas/clases';
import { AVISO, QUITAR } from '../piezas';
import { useAuth } from '@/auth/AuthContext';
import { contarCola } from './db';
import { activar, bloquesLocales, disponibles, olvidar, sincronizar, type EquipoLocal } from './equipo';
import { cajeros, ponerPin, pinValido } from './pin';
import { porRevisar, type PorRevisar } from './subida';

/**
 * ⋯ › Sin conexión (pos-3): estado del equipo (activado, modo, números que le quedan, ventas por subir), activarlo
 * (quien puede anular facturas), poner sus números al día y crear el PIN del cajero para entrar sin internet.
 */
/** Nota gris bajo un dato o un botón. */
const HINT = 'm-0 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:flex-none';

export function ModalOffline({ equipo, onCambio, onSubir, onCerrar }: { equipo: EquipoLocal | null; onCambio: () => void; onSubir: (avisar: boolean) => Promise<void>; onCerrar: () => void }) {
  const { usuario, puede } = useAuth();
  const [nombre, setNombre] = useState('Recepción'), [pin, setPin] = useState(''), [pin2, setPin2] = useState(''), [oc, setOc] = useState('');
  const [est, setEst] = useState<{ modo: string; disp: Record<string, number>; cola: number; actualizado: number | null; conPin: boolean } | null>(null), [rev, setRev] = useState<PorRevisar[]>([]);
  const cargar = () => void Promise.all([bloquesLocales(), disponibles(), contarCola(), cajeros(), porRevisar()]).then(([b, d, n, cs, r]) => (setRev(r),
    setEst({ modo: b?.modo ?? '', disp: d, cola: n, actualizado: b?.actualizado ?? null, conPin: cs.some((c) => c.id === usuario?.id) }))).catch(() => undefined);
  useEffect(cargar, [equipo]); // eslint-disable-line react-hooks/exhaustive-deps
  const hacer = async (k: string, fn: () => Promise<string>) => {
    setOc(k);
    try { toast('ok', await fn()); onCambio(); cargar(); } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOc(''); }
  };
  const olvidarEquipo = async () => {
    if (est?.cola) return toast('warn', `Hay ${est.cola} ventas sin subir: conéctalo a internet antes de quitarlo.`);
    if ((await confirmar({ title: '¿Quitar este equipo?', text: 'Ya no podrá cobrar sin conexión hasta activarlo de nuevo.', confirmButtonText: 'Quitar', icon: 'warning' })).isConfirmed)
      void hacer('olvidar', async () => { await olvidar(); return 'Equipo quitado de este navegador.'; });
  };
  const n = (k: string) => (est?.disp[k] ?? 0).toLocaleString('es-DO');
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Sin conexión" subtitulo="Para seguir cobrando cuando se cae el internet." icono="cloud-off"
      pie={<Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}>
      <Apilado>
        {!window.isSecureContext ? <p className={AVISO}><Icono n="lock" /> Cobrar sin conexión necesita que el sistema se abra con HTTPS (candado en la barra de direcciones): el cifrado del equipo y la app instalable no funcionan con http.</p>
        : !equipo ? (puede('puede_anular_facturas') ? <>
          <p className={HINT}><Icono n="info" /> Activa este equipo una vez: recibirá números reservados para facturar aunque no haya internet.</p>
          <Campo etiqueta="Nombre del equipo" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <Boton variante="primary" icono="cloud-off" ocupado={oc === 'activar'} disabled={!!oc || nombre.trim().length < 3} onClick={() => void hacer('activar', () => activar(nombre.trim()))}>Activar este equipo</Boton>
        </> : <p className={HINT}><Icono n="lock" /> Este equipo no está activado. Pídeselo a quien puede anular facturas.</p>) : <>
          <dl className={PARES}>
            <div className="contents"><dt>Equipo</dt><dd>{equipo.nombre}</dd></div>
            <div className="contents"><dt>Modo</dt><dd>{est?.modo === 'serie_b' ? 'Serie B (modelo 4.2)' : 'Comprobante al volver (modelo 3.2)'}</dd></div>
            <div className="contents"><dt>Facturas disponibles</dt><dd>{n('interno')}{est?.modo === 'serie_b' && <small className="text-muted-foreground"> · B02 {n('B02')} · B01 {n('B01')}</small>}</dd></div>
            <div className="contents"><dt>Ventas por subir</dt><dd className={est?.cola ? 'font-bold text-aviso-texto' : ''}>{est?.cola ?? 0}</dd></div>
            {est?.actualizado && <div className="contents"><dt>Números al día</dt><dd>{new Date(est.actualizado).toLocaleString('es-DO', { dateStyle: 'short', timeStyle: 'short' })}</dd></div>}
          </dl>
          {!!est?.cola && <Boton variante="primary" icono="upload" ocupado={oc === 'subir'} disabled={!!oc} onClick={() => void (async () => { setOc('subir'); await onSubir(true); setOc(''); cargar(); })()}>Subir ahora</Boton>}
          {rev.length > 0 && <section className="grid gap-2 rounded-lg bg-aviso/10 p-4" aria-label="Por revisar">
            <b className="flex items-center gap-2 text-aviso-texto"><Icono n="triangle-alert" /> Por revisar ({rev.length})</b>
            <ul className="m-0 grid list-none gap-2 p-0">{rev.map((r) => <li key={r.uuid} className="grid gap-0.5"><span><b>{r.numero}</b> · RD$ {r.total.toLocaleString('es-DO', { minimumFractionDigits: 2 })}</span><small className="text-muted-foreground wrap-anywhere">{r.motivo}</small></li>)}</ul>
            <p className={HINT}>Siguen guardadas en este equipo. Un administrador las revisa; se reintentan al subir.</p>
          </section>}
          <Boton variante="ghost" icono="refresh-cw" ocupado={oc === 'sync'} disabled={!!oc} onClick={() => void hacer('sync', async () => {
            const r = await sincronizar(); r.avisos.forEach((a) => toast('warn', a)); return 'Números del equipo al día.'; })}>Actualizar números</Boton>
          {usuario && <section className="grid gap-2 rounded-lg border border-dashed border-border p-4" aria-label="PIN para entrar sin conexión">
            <b className="flex items-center gap-2"><Icono n="key-round" /> {est?.conPin ? 'Cambiar mi PIN' : 'Crear mi PIN'} para entrar sin internet</b>
            <div className="grid gap-2 sm:grid-cols-2">
              <Campo etiqueta="PIN nuevo" ayuda="De 4 a 8 números." type="password" inputMode="numeric" autoComplete="new-password" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
              <Campo etiqueta="Repite el PIN" type="password" inputMode="numeric" autoComplete="new-password" maxLength={8} value={pin2}
                error={pin2.length >= pin.length && pin2 && pin !== pin2 ? 'Los dos PIN no coinciden.' : null} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} />
            </div>
            <Boton variante="primary" icono="check" ocupado={oc === 'pin'} disabled={!!oc || !pinValido(pin) || pin !== pin2}
              onClick={() => void hacer('pin', async () => { await ponerPin(usuario.id, usuario.nombreCompleto, pin); setPin(''); setPin2(''); return 'PIN guardado en este equipo.'; })}>Guardar PIN</Boton>
          </section>}
          <Boton variante="ghost" icono="trash-2" className={QUITAR} disabled={!!oc} onClick={() => void olvidarEquipo()}>Quitar este equipo</Boton>
        </>}
      </Apilado>
    </Modal>
  );
}
