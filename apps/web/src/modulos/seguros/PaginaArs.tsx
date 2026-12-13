import { useMemo, useState } from 'react';
import type { Ars } from '@ecovita/shared';
import { AccionesCabecera, Boton, confirmar, Icono, nf, PestanasGoo, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { FormArs } from './FormArs';
import { ListaArs } from './Lista';
import { Tarifario } from './Tarifario';
import { Lotes } from './Lotes';
import { Antiguedad } from './Antiguedad';
import './seguros.css';

/**
 * Finanzas › Seguros (ARS) · fin-9a (docs/plan-seguros-ars.md): catálogo de ARS con lo que debe cada una (reclamos por
 * reclamar o reclamados). Ver con «Ver facturas»; crear, editar y desactivar con «Facturar» (los permisos del PHP).
 */
type Vista = 'activas' | 'privadas' | 'publicas' | 'inactivas';

export default function PaginaArs() {
  const { puede } = useAuth(), editable = puede('puede_crear_facturas');
  const { datos: d, error, recargar } = useConsulta(api.claveLista, api.lista, { mantener: true });
  const [vista, setVista] = useState<Vista>('activas'), [q, setQ] = useState(''), [form, setForm] = useState<Partial<Ars> | null>(null);
  const [tar, setTar] = useState<Ars | null>(null); // fin-9b: el tarifario abierto
  const [lotesAb, setLotesAb] = useState(false), [antAb, setAntAb] = useState(false); // fin-9c: reclamaciones por lote · fin-9e: antigüedad
  const filtro: Record<Vista, (a: Ars) => boolean> = { activas: (a) => a.activa, privadas: (a) => a.activa && !a.publica, publicas: (a) => a.activa && a.publica, inactivas: (a) => !a.activa };
  const items = useMemo(() => (d ?? []).filter(filtro[vista]).filter((a) => !q.trim() || `${a.nombre} ${a.rnc}`.toLowerCase().includes(q.trim().toLowerCase())), [d, vista, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const cuenta = (v: Vista) => (d ?? []).filter(filtro[v]).length;
  const total = (d ?? []).reduce((s, a) => s + a.por_cobrar, 0), sinRnc = (d ?? []).filter((a) => a.activa && !a.rnc).length;
  const alternar = async (a: Ars) => {
    if (a.activa && !(await confirmar({ title: `¿Desactivar «${a.nombre}»?`, text: 'No se podrá elegir en las citas nuevas; lo que ya debe se sigue cobrando.', icon: 'question', confirmButtonText: 'Desactivar' })).isConfirmed) return;
    try { toast('ok', (await api.guardar({ ...a, activa: !a.activa })).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <div className="ck-page ck-apilado">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="shield-plus" /></span> Seguros (ARS)</h1>
          <p className="ck-sub">Las ARS con las que trabaja la clínica y lo que cada una debe por las citas que cubrió.</p></div>
        <AccionesCabecera celular={[{ ico: 'calendar-clock', txt: 'Antigüedad', fn: () => setAntAb(true) }, { ico: 'files', txt: 'Reclamaciones', fn: () => setLotesAb(true) }]}><Boton icono="calendar-clock" onClick={() => setAntAb(true)}>Antigüedad</Boton><Boton icono="files" onClick={() => setLotesAb(true)}>Reclamaciones</Boton>
          {editable && <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Nueva ARS</Boton>}</AccionesCabecera>
      </header>
      <PestanasGoo etiqueta="Vistas de ARS" activa={vista} onCambiar={(x) => setVista(x as Vista)}
        pestanas={([['activas', 'Activas', 'shield-plus'], ['privadas', 'Privadas', 'building-2'], ['publicas', 'Públicas', 'landmark'], ['inactivas', 'Inactivas', 'archive']] as const).map(([v, t, ic]) => ({ valor: v, etiqueta: t, icono: ic, contador: d ? cuenta(v) : undefined }))} />
      <section className="ck-sec sg-pulso" aria-label="De un vistazo">
        {([['shield-plus', 'ARS activas', d ? nf(cuenta('activas')) : '—'], ['hand-coins', 'Por cobrar a las ARS', d ? `RD$ ${nf(total, 2)}` : '—'], ['triangle-alert', 'Activas sin RNC', d ? nf(sinRnc) : '—']] as const).map(([ic, t, n]) => (
          <div key={t} className="ck-card sg-kpi"><span><Icono n={ic} /></span><b>{n}</b><small>{t}</small></div>))}
      </section>
      <section className="ck-sec">
        <div className="ck-search"><Icono n="search" /><input className="ck-input" value={q} placeholder="Buscar por nombre o RNC" aria-label="Buscar ARS" onChange={(e) => setQ(e.target.value)} /></div>
      </section>
      <section className="ck-card ck-lista" aria-busy={!d}>
        {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div>
          <Boton icono="rotate-ccw" onClick={recargar}>Reintentar</Boton></div>
          : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : !items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="shield-plus" /></div><div className="ck-empty__t">{q ? 'Nada coincide con la búsqueda' : 'No hay ARS en esta vista'}</div>
              <div className="ck-empty__s">{q ? 'Prueba con otra palabra o con el RNC sin guiones.' : 'Agrega la ARS con «Nueva ARS».'}</div></div>
              : <ListaArs items={items} editable={editable} abrir={setForm} alternar={(a) => void alternar(a)} tarifario={setTar} />}
      </section>
      <Lotes abierto={lotesAb} ars={d ?? []} editable={editable} onCerrar={() => { setLotesAb(false); recargar(); }} />
      <Antiguedad abierto={antAb} onCerrar={() => setAntAb(false)} onLotes={() => { setAntAb(false); setLotesAb(true); }} />
      <Tarifario ars={tar} editable={editable} onCerrar={() => setTar(null)} />
      <FormArs inicial={form} editable={editable} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />
    </div>
  );
}
