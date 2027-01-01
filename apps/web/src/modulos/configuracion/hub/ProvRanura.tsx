import { useState } from 'react';
import { PRESETS_SMTP, TIPOS_PROV, k2, type CampoProv, type CanalProv, type EstadoProv } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo as CampoKit, Icono, Interruptor, nf, Relleno, Rotulo } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import type { Seccion } from '../secciones/useSeccion';
import * as api from '../api';
import { clavesSmtp, dondeSeConsigue } from './claves';
import { Campo } from './Campos';
import { AYUDA, CAMPOS, CHIPS, RES_MAL, RES_OK } from '../clases';
import { BARRA, ENLACE, PROBAR, PROBAR_FILA, PROBAR_TITULO, tonoBarra } from './clases';

/**
 * Una ranura de proveedor (hub-3): su estado (listo, agotado, uso de hoy frente a su límite), subir / bajar en el orden y,
 * al abrirla, sus datos: la 1 es la de siempre (sus datos están arriba; aquí solo el límite) y la 2 y 3 eligen proveedor
 * y piden lo que ese proveedor necesita. «Probar este proveedor» envía por ESTE, sin cambio automático.
 */
interface Props { s: Seccion; canal: CanalProv; e: EstadoProv | undefined; slot: number; pos: number; total: number; mover: (d: -1 | 1) => void; recargar: () => void }
const P = (c: CanalProv) => (c === 'whatsapp' ? 'wa' : c);

export function ProvRanura({ s, canal, e, slot, pos, total, mover, recargar }: Props) {
  const [abierta, setAbierta] = useState(false), [para, setPara] = useState(''), [r, setR] = useState<{ ok: boolean; txt: string } | null>(null), [ocupado, setOcupado] = useState(false);
  const k = (c: string) => (slot === 1 ? `${P(canal)}1_${c}` : k2(canal, slot, c));
  const activo = slot === 1 || s.b<boolean>(k('activo')), tipo = slot === 1 ? e?.tipo ?? '' : s.b<string>(k('tipo')), def = TIPOS_PROV[canal].find((t) => t.k === tipo) ?? TIPOS_PROV[canal][0]!;
  const limite = s.b<number>(k('limite')) ?? 0, periodo = s.b<string>(k('periodo')) ?? 'dia', usado = e ? (periodo === 'mes' ? e.usoMes : e.usoHoy) : 0;
  const pct = limite ? Math.min(100, (usado / limite) * 100) : 0;
  const estado = (!activo ? ['Apagado', 'neutro'] : e?.agotado ? ['Sin cuota', 'peligro'] : e && !e.listo ? ['Faltan datos', 'aviso'] : ['Listo', 'ok']) as [string, 'neutro' | 'peligro' | 'aviso' | 'ok'];
  const probar = async () => {
    setOcupado(true); setR(null);
    try { const x = await api.probarProveedor(canal, slot, para); setR({ ok: x.ok, txt: x.ok ? x.detalle ?? 'Enviado.' : x.error ?? 'No se pudo enviar.' }); recargar(); }
    catch (x) { setR({ ok: false, txt: (x as Error).message }); } finally { setOcupado(false); }
  };
  const reactivar = async () => { setOcupado(true); try { await api.reactivarProveedor(canal, slot); recargar(); } finally { setOcupado(false); } };
  const campo = (c: CampoProv) => {
    const [base, ph0] = def.campos[c] ?? [];
    if (!base) return null;
    const q = canal === 'correo' && (c === 'cuenta' || c === 'clave') ? clavesSmtp(s.b<string>(k('host'))) : undefined;
    const l = q ? `${base} (${c === 'cuenta' ? q.usuario : q.clave})` : base, ph = (c === 'cuenta' && q?.ej) || ph0, h = q?.donde ?? dondeSeConsigue(canal, def.k, c);
    if (c === 'cifrado') return <div key={c} className="flex min-w-0 flex-col gap-2"><Rotulo>{l}</Rotulo><Alternar etiqueta={l} valor={s.b<string>(k(c))} onCambiar={(v) => s.poner(k(c), v)}
      opciones={[{ valor: 'tls', etiqueta: 'TLS' }, { valor: 'ssl', etiqueta: 'SSL' }, { valor: 'none', etiqueta: 'Ninguno' }]} /></div>;
    return <Campo key={c} s={s} k={k(c)} l={`${l}${c === 'plantilla' ? '' : ' *'}`} ph={ph} h={h} tipo={c === 'puerto' ? 'number' : 'text'} secreto={c === 'clave'} />;
  };
  return (
    <li className={cn('rounded-md border border-border bg-card px-4 py-2 transition-opacity', e?.agotado && 'border-destructive/40 ring-3 ring-destructive/8', !activo && 'opacity-70')}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 sm:flex-nowrap">
        <span className={cn('grid size-8 flex-none place-items-center rounded-full text-sm font-extrabold text-primary-foreground', activo ? 'bg-primary' : 'bg-muted-foreground')} aria-label={`Puesto ${pos + 1}`}>{pos + 1}</span>
        <button type="button" className="flex min-w-0 flex-1 basis-48 flex-col gap-1 border-0 bg-transparent py-1 text-left text-foreground sm:basis-auto [&_b]:truncate [&_b]:text-sm [&_small]:text-xs [&_small]:text-muted-foreground" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
          <b>{slot === 1 ? e?.nombre ?? 'Principal' : (s.b<string>(k('nombre')) || '').trim() || `${def.t} (${slot})`}</b>
          <small>{slot === 1 ? 'Principal · sus datos están arriba' : def.t}{limite ? ` · ${nf(usado)} de ${nf(limite)} ${periodo === 'mes' ? 'este mes' : 'hoy'}` : e ? ` · ${nf(e.usoHoy)} hoy` : ''}</small>
          {limite > 0 && <span className={cn(BARRA, 'mt-1 max-w-72')}><Relleno pct={pct} className={tonoBarra(pct)} /></span>}
        </button>
        <Insignia tono={estado[1]} className="ml-12 flex-none sm:ml-0">{estado[0]}</Insignia>
        <span className="ml-auto inline-flex flex-none gap-2">
          <BotonIcono icono="chevron-up" etiqueta="Usar antes" disabled={pos === 0} onClick={() => mover(-1)} />
          <BotonIcono icono="chevron-down" etiqueta="Usar después" disabled={pos === total - 1} onClick={() => mover(1)} />
          <BotonIcono icono={abierta ? 'chevron-right' : 'settings'} etiqueta={abierta ? 'Cerrar' : 'Configurar'} onClick={() => setAbierta(!abierta)} />
        </span>
      </div>
      {e?.agotado && <p className={cn(RES_MAL, 'mt-2')}><Icono n="gauge" /><span><b>Sin cuota</b> desde {new Date(e.agotado.desde).toLocaleString('es-DO', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' })}: {e.agotado.motivo.replace(/\.$/, '')}.
        Vuelve solo el {new Date(e.agotado.hasta).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} <button type="button" className={ENLACE} disabled={ocupado} onClick={() => void reactivar()}><Icono n="rotate-ccw" /> Reactivar ya</button></span></p>}
      {abierta && <div className="mt-2 flex min-w-0 flex-col gap-4 border-t border-dashed border-border px-1 pt-4 pb-1">
        {slot > 1 && <>
          <div className="inline-flex items-center gap-2 text-sm font-bold"><Interruptor checked={activo} onChange={(x) => s.poner(k('activo'), x.target.checked)} aria-label="Usar este proveedor" /><span>Usar este proveedor</span></div>
          <div className={CHIPS} role="group" aria-label="Proveedor">{TIPOS_PROV[canal].map((t) => <Chip key={t.k} seleccionado={tipo === t.k} aria-pressed={tipo === t.k} title={t.d} onClick={() => s.poner(k('tipo'), t.k)}>{t.t}</Chip>)}</div>
          {canal === 'correo' && <div className={CHIPS}>{PRESETS_SMTP.map(([n, h, pto, c]) => <Chip key={n} seleccionado={s.b<string>(k('host')) === h}
            onClick={() => { s.poner(k('host'), h); s.poner(k('puerto'), pto); s.poner(k('cifrado'), c); if (!s.b<string>(k('nombre'))) s.poner(k('nombre'), n); }}>{n}</Chip>)}</div>}
          <div className={CAMPOS}>
            <Campo s={s} k={k('nombre')} l="Nombre para reconocerlo" ph={`${def.t} (${slot})`} />
            {(['host', 'puerto', 'cifrado', 'cuenta', 'clave', 'origen', 'plantilla'] as CampoProv[]).map(campo)}
          </div>
        </>}
        <div className={CAMPOS}>
          <CampoKit etiqueta="Límite de envíos" ayuda="0 = sin límite propio (cambia solo cuando el proveedor avise que no hay cuota). Ej.: Brevo gratis = 300 al día." type="number" min={0} value={limite} onChange={(x) => s.poner(k('limite'), Math.max(0, Number(x.target.value) || 0))} />
          <div className="flex min-w-0 flex-col gap-2"><Rotulo>Por</Rotulo><Alternar etiqueta="Periodo del límite" valor={periodo} onCambiar={(v) => s.poner(k('periodo'), v)} opciones={[{ valor: 'dia', etiqueta: 'Día' }, { valor: 'mes', etiqueta: 'Mes' }]} /></div>
        </div>
        <div className={PROBAR}><span className={PROBAR_TITULO}><Icono n="flask-conical" /> Probar este proveedor</span>
          <div className={PROBAR_FILA}><CampoKit type={canal === 'correo' ? 'email' : 'tel'} value={para} placeholder={canal === 'correo' ? 'correo@ejemplo.com' : '+1 809 000 0000'} aria-label="Enviar la prueba a" onChange={(x) => setPara(x.target.value)} />
            <Boton variante="soft" icono="send" ocupado={ocupado} disabled={!para.trim()} onClick={() => void probar()}>Enviar prueba</Boton></div>
          <small className={AYUDA}>Usa lo <b>guardado</b> y solo este proveedor (sin cambio automático).</small>
          {r && <p className={r.ok ? RES_OK : RES_MAL} role="status"><Icono n={r.ok ? 'circle-check' : 'circle-x'} /><span>{r.txt}</span></p>}
        </div>
      </div>}
    </li>
  );
}
