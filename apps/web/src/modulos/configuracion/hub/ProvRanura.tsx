import { useState } from 'react';
import { PRESETS_SMTP, TIPOS_PROV, k2, type CampoProv, type CanalProv, type EstadoProv } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, Interruptor, nf } from '@/kit';
import type { Seccion } from '../secciones/useSeccion';
import * as api from '../api';
import { Campo } from './Campos';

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
  const estado = !activo ? ['Apagado', ''] : e?.agotado ? ['Sin cuota', 'ck-tag--danger'] : e && !e.listo ? ['Faltan datos', 'ck-tag--warn'] : ['Listo', 'ck-tag--ok'];
  const probar = async () => {
    setOcupado(true); setR(null);
    try { const x = await api.probarProveedor(canal, slot, para); setR({ ok: x.ok, txt: x.ok ? x.detalle ?? 'Enviado.' : x.error ?? 'No se pudo enviar.' }); recargar(); }
    catch (x) { setR({ ok: false, txt: (x as Error).message }); } finally { setOcupado(false); }
  };
  const reactivar = async () => { setOcupado(true); try { await api.reactivarProveedor(canal, slot); recargar(); } finally { setOcupado(false); } };
  const campo = (c: CampoProv) => {
    const [l, ph] = def.campos[c] ?? [];
    if (!l) return null;
    if (c === 'cifrado') return <div key={c} className="ck-field"><span className="ck-lbl">{l}</span><Alternar etiqueta={l} valor={s.b<string>(k(c))} onCambiar={(v) => s.poner(k(c), v)}
      opciones={[{ valor: 'tls', etiqueta: 'TLS' }, { valor: 'ssl', etiqueta: 'SSL' }, { valor: 'none', etiqueta: 'Ninguno' }]} /></div>;
    return <Campo key={c} s={s} k={k(c)} l={`${l}${c === 'plantilla' ? '' : ' *'}`} ph={ph} tipo={c === 'puerto' ? 'number' : 'text'} secreto={c === 'clave'} />;
  };
  return (
    <li className={`cfg-prov${e?.agotado ? ' is-agotado' : ''}${activo ? '' : ' is-off'}`}>
      <div className="cfg-prov__fila">
        <span className="cfg-prov__n" aria-label={`Puesto ${pos + 1}`}>{pos + 1}</span>
        <button type="button" className="cfg-prov__t" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
          <b>{slot === 1 ? e?.nombre ?? 'Principal' : (s.b<string>(k('nombre')) || '').trim() || `${def.t} (${slot})`}</b>
          <small>{slot === 1 ? 'Principal · sus datos están arriba' : def.t}{limite ? ` · ${nf(usado)} de ${nf(limite)} ${periodo === 'mes' ? 'este mes' : 'hoy'}` : e ? ` · ${nf(e.usoHoy)} hoy` : ''}</small>
          {limite > 0 && <span className={`cfg-prov__barra${pct >= 90 ? ' is-mal' : pct >= 70 ? ' is-medio' : ''}`}><i style={{ width: `${pct}%` }} /></span>}
        </button>
        <span className={`ck-tag ${estado[1]}`}>{estado[0]}</span>
        <span className="cfg-prov__acts">
          <BotonIcono icono="chevron-up" etiqueta="Usar antes" disabled={pos === 0} onClick={() => mover(-1)} />
          <BotonIcono icono="chevron-down" etiqueta="Usar después" disabled={pos === total - 1} onClick={() => mover(1)} />
          <BotonIcono icono={abierta ? 'chevron-right' : 'settings'} etiqueta={abierta ? 'Cerrar' : 'Configurar'} onClick={() => setAbierta(!abierta)} />
        </span>
      </div>
      {e?.agotado && <p className="cfg-hub-res is-mal"><Icono n="gauge" /><span><b>Sin cuota</b> desde {new Date(e.agotado.desde).toLocaleString('es-DO', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' })}: {e.agotado.motivo.replace(/\.$/, '')}.
        Vuelve solo el {new Date(e.agotado.hasta).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} <button type="button" className="cfg-link" disabled={ocupado} onClick={() => void reactivar()}><Icono n="rotate-ccw" /> Reactivar ya</button></span></p>}
      {abierta && <div className="cfg-prov__cuerpo">
        {slot > 1 && <>
          <div className="cfg-prov__on"><Interruptor checked={activo} onChange={(x) => s.poner(k('activo'), x.target.checked)} aria-label="Usar este proveedor" /><span>Usar este proveedor</span></div>
          <div className="cfg-hub-chips" role="group" aria-label="Proveedor">{TIPOS_PROV[canal].map((t) => <button key={t.k} type="button" className={`ck-chip${tipo === t.k ? ' is-active' : ''}`} aria-pressed={tipo === t.k} title={t.d} onClick={() => s.poner(k('tipo'), t.k)}>{t.t}</button>)}</div>
          {canal === 'correo' && <div className="cfg-hub-presets">{PRESETS_SMTP.map(([n, h, pto, c]) => <button key={n} type="button" className={`ck-chip${s.b<string>(k('host')) === h ? ' is-active' : ''}`}
            onClick={() => { s.poner(k('host'), h); s.poner(k('puerto'), pto); s.poner(k('cifrado'), c); if (!s.b<string>(k('nombre'))) s.poner(k('nombre'), n); }}>{n}</button>)}</div>}
          <div className="cfg-hub-grid">
            <Campo s={s} k={k('nombre')} l="Nombre para reconocerlo" ph={`${def.t} (${slot})`} />
            {(['host', 'puerto', 'cifrado', 'cuenta', 'clave', 'origen', 'plantilla'] as CampoProv[]).map(campo)}
          </div>
        </>}
        <div className="cfg-hub-grid">
          <label className="ck-field"><span className="ck-lbl">Límite de envíos</span><input className="ck-input" type="number" min={0} value={limite} onChange={(x) => s.poner(k('limite'), Math.max(0, Number(x.target.value) || 0))} />
            <small className="cfg-hint">0 = sin límite propio (cambia solo cuando el proveedor avise que no hay cuota). Ej.: Brevo gratis = 300 al día.</small></label>
          <div className="ck-field"><span className="ck-lbl">Por</span><Alternar etiqueta="Periodo del límite" valor={periodo} onCambiar={(v) => s.poner(k('periodo'), v)} opciones={[{ valor: 'dia', etiqueta: 'Día' }, { valor: 'mes', etiqueta: 'Mes' }]} /></div>
        </div>
        <div className="cfg-hub-probar"><span className="cfg-hub-probar__t"><Icono n="flask-conical" /> Probar este proveedor</span>
          <div className="cfg-hub-probar__f"><input className="ck-input" type={canal === 'correo' ? 'email' : 'tel'} value={para} placeholder={canal === 'correo' ? 'correo@ejemplo.com' : '+1 809 000 0000'} aria-label="Enviar la prueba a" onChange={(x) => setPara(x.target.value)} />
            <Boton variante="soft" icono="send" ocupado={ocupado} disabled={!para.trim()} onClick={() => void probar()}>Enviar prueba</Boton></div>
          <small className="cfg-hint">Usa lo GUARDADO y solo este proveedor (sin cambio automático).</small>
          {r && <p className={`cfg-hub-res${r.ok ? ' is-ok' : ' is-mal'}`} role="status"><Icono n={r.ok ? 'circle-check' : 'circle-x'} /><span>{r.txt}</span></p>}
        </div>
      </div>}
    </li>
  );
}
