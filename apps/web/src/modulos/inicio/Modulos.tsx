import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DatosDash, KpiModulo, ModuloDash } from '@ecovita/shared';
import { Boton, Icono, Modal, money, nf } from '@/kit';
import { FalloBloque } from './Estados';
import { oculto } from './usePanel';

/**
 * «Explorar» y «Tus módulos» (dashboard.js › renderExplora y renderModulos). Explorar: métodos de pago, servicios estrella
 * y gastos por concepto, a demanda (barras horizontales sencillas; su vista 3D llega con dash-7). Tus módulos: fila
 * deslizable con scroll snap (no gira sola), primero los del perfil; tocar una tarjeta abre su detalle con todos sus KPIs.
 */
const fmt = (k: KpiModulo, privado: boolean) => k.v === null ? '—' : k.fmt === 'money' ? oculto(privado, money(k.v)) : k.fmt === 'pct' ? `${nf(k.v, 1)} %` : nf(k.v, k.fmt === 'dec' ? 1 : 0);

function Barras({ titulo, filas, dinero, privado }: { titulo: string; filas: { k: string; t: number }[]; dinero: boolean; privado: boolean }) {
  const max = Math.max(1, ...filas.map((f) => f.t));
  if (!filas.length) return null; // una tarjeta vacía en «Explorar» no aporta
  return (
    <article className="ck-card dsh-mini">
      <h3>{titulo}</h3>
      {filas.length ? (
        <ul className="dsh-hbar">
          {filas.slice(0, 6).map((f) => (
            <li key={f.k}><span title={f.k}>{f.k}</span><i style={{ ['--w' as string]: (f.t / max).toFixed(2) }} />
              <b>{dinero ? oculto(privado, `RD$ ${nf(f.t, 0)}`) : nf(f.t)}</b></li>
          ))}
        </ul>
      ) : <p className="dsh-vacio">Sin datos en el período.</p>}
    </article>
  );
}

export function Explorar({ d, privado }: { d: DatosDash; privado: boolean }) {
  const fi = d.finanzas, ag = d.agenda?.ok ? d.agenda.d : null;
  if (!fi && !ag) return null;
  return (
    <section className="dsh-explora" aria-label="Explorar">
      <h2 className="dsh-sec__t"><Icono n="chart-pie" />Explorar</h2>
      <div className="dsh-explora__grid">
        {fi && !fi.ok && <FalloBloque titulo="Dinero" error={fi.error} />}
        {fi?.ok && <Barras titulo="Métodos de pago" filas={fi.d.metodos} dinero privado={privado} />}
        {fi?.ok && <Barras titulo="Servicios estrella" filas={fi.d.servicios} dinero privado={privado} />}
        {fi?.ok && <Barras titulo="Gastos por concepto" filas={fi.d.por_concepto} dinero privado={privado} />}
        {ag && <Barras titulo="Estudios más pedidos" filas={ag.citas.estudios.map((e) => ({ k: e.k, t: e.n }))} dinero={false} privado={privado} />}
        {ag && <Barras titulo="Cómo agendan" filas={ag.citas.origen.map((o) => ({ k: o.k === 'web' ? 'Por la web' : o.k === 'admin' ? 'En la clínica' : o.k, t: o.n }))} dinero={false} privado={privado} />}
        {fi?.ok && fi.d.disponible && (
          <article className="ck-card dsh-mini">
            <h3>Disponible en cuentas</h3>
            <ul className="dsh-cascada">
              <li><span>Cajas chicas</span><b>{oculto(privado, money(fi.d.disponible.cajas))}</b></li>
              <li><span>Bancos</span><b>{oculto(privado, money(fi.d.disponible.bancos))}</b></li>
              <li className="is-total"><span>Total</span><b>{oculto(privado, money(fi.d.disponible.total))}</b></li>
            </ul>
          </article>
        )}
      </div>
    </section>
  );
}

export function TusModulos({ d, privado }: { d: DatosDash; privado: boolean }) {
  const [abierto, setAbierto] = useState<ModuloDash | null>(null);
  const ir = useNavigate();
  const m = d.modulos;
  if (!m) return null;
  if (!m.ok) return <FalloBloque titulo="Tus módulos" error={m.error} />;
  return (
    <section className="dsh-mods" aria-label="Tus módulos">
      <h2 className="dsh-sec__t"><Icono n="layout-grid" />Tus módulos</h2>
      <div className="dsh-mods__fila">
        {m.d.filter((x) => x.kpis.length && !d.mi_panel.ocultas.includes(x.id))
          .sort((a, b) => Number(d.mi_panel.fijados.includes(b.id)) - Number(d.mi_panel.fijados.includes(a.id))).map((x) => {
          const [k0, ...resto] = x.kpis;
          return (
            <button key={x.id} type="button" className="ck-card dsh-mod" aria-label={`Ver el detalle de ${x.titulo}`} onClick={() => setAbierto(x)}>
              <span className="dsh-mod__cab"><Icono n={x.icono} /><b>{x.titulo}</b><Icono n="arrow-right" /></span>
              {k0 && <span className="dsh-mod__v"><b>{k0.fmt === 'money' && k0.v !== null ? oculto(privado, `RD$ ${nf(k0.v, 0)}`) : fmt(k0, privado)}</b><small>{k0.label}</small></span>}
              <span className="dsh-mod__resto">{resto.slice(0, 3).map((k) => <span key={k.id}>{k.label}<b>{fmt(k, privado)}</b></span>)}</span>
            </button>
          );
        })}
      </div>
      <Modal abierto={!!abierto} onCerrar={() => setAbierto(null)} titulo={abierto?.titulo ?? ''} icono={abierto?.icono}
        pie={abierto && <Boton variante="primary" icono="arrow-right" onClick={() => ir(abierto.url)}>Abrir {abierto.titulo}</Boton>}>
        {abierto && (
          <ul className="dsh-modkpis">
            {abierto.kpis.map((k) => (
              <li key={k.id}><Icono n={k.icono} /><span>{k.label}</span><b>{fmt(k, privado)}</b>
                {k.delta !== null && <small className={k.delta >= 0 ? 'is-up' : 'is-down'}>{k.delta >= 0 ? '+' : ''}{nf(k.delta, 1)} %</small>}</li>
            ))}
          </ul>
        )}
      </Modal>
    </section>
  );
}
