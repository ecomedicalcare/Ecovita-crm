import { useMemo, useState } from 'react';
import type { Ars } from '@ecovita/shared';
import { AccionesCabecera, BarraLista, Boton, Buscador, CabeceraPagina, Cargando, confirmar, Lista, nf, Pagina, PestanasGoo, TarjetaCifra, toast, Vacio } from '@/kit';
import { avisarPapelera } from '../papelera/deshacer';
import { usePapeleraDe } from '../papelera/enlace';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { FormArs } from './FormArs';
import { ListaArs } from './Lista';
import { Tarifario } from './Tarifario';
import { Lotes } from './Lotes';
import { Antiguedad } from './Antiguedad';

/**
 * Finanzas › Seguros (ARS) · fin-9a (docs/plan-seguros-ars.md): catálogo de ARS con lo que debe cada una (reclamos por
 * reclamar o reclamados). Ver con «Ver facturas»; crear, editar y desactivar con «Facturar».
 */
type Vista = 'activas' | 'privadas' | 'publicas' | 'inactivas';

export default function PaginaArs() {
  const papelera = usePapeleraDe('seguros');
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
  const eliminar = async (a: Ars) => {
    const r = await confirmar({ title: `¿Enviar «${a.nombre}» a la papelera?`, text: 'Es para una ARS creada por error o repetida. Si ya tiene pacientes, citas o reclamos, desactívala.', icon: 'warning',
      input: 'text', inputPlaceholder: 'Motivo (opcional)', inputAttributes: { maxlength: '300' }, confirmButtonText: 'Enviar a la papelera', confirmButtonColor: 'danger' });
    if (!r.isConfirmed) return;
    try { const x = await api.eliminar(a.id, String(r.value ?? '')); avisarPapelera(x.mensaje, 'ars', x.ids); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <Pagina>
      <CabeceraPagina icono="shield-plus" titulo="Seguros (ARS)" sub="Las ARS con las que trabaja la clínica y lo que cada una debe por las citas que cubrió."
        acciones={<AccionesCabecera mas={[papelera]} celular={[{ ico: 'calendar-clock', txt: 'Antigüedad', fn: () => setAntAb(true) }, { ico: 'files', txt: 'Reclamaciones', fn: () => setLotesAb(true) }]}>
          <Boton icono="calendar-clock" onClick={() => setAntAb(true)}>Antigüedad</Boton><Boton icono="files" onClick={() => setLotesAb(true)}>Reclamaciones</Boton>
          {editable && <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Nueva ARS</Boton>}
        </AccionesCabecera>} />
      <PestanasGoo etiqueta="Vistas de ARS" activa={vista} onCambiar={(x) => setVista(x as Vista)}
        pestanas={([['activas', 'Activas', 'shield-plus'], ['privadas', 'Privadas', 'building-2'], ['publicas', 'Públicas', 'landmark'], ['inactivas', 'Inactivas', 'archive']] as const).map(([v, t, ic]) => ({ valor: v, etiqueta: t, icono: ic, contador: d ? cuenta(v) : undefined }))} />
      <section className="flex flex-wrap items-stretch gap-2" aria-label="De un vistazo">
        <TarjetaCifra c={{ icono: 'shield-plus', etiqueta: 'ARS activas', valor: d ? nf(cuenta('activas')) : '—', nota: d ? `${nf(cuenta('publicas'))} pública(s) · ${nf(cuenta('privadas'))} privada(s)` : undefined }} />
        <TarjetaCifra c={{ icono: 'hand-coins', etiqueta: 'Por cobrar a las ARS', valor: d ? `RD$ ${nf(total, 2)}` : '—', nota: 'reclamos por reclamar o reclamados', onClick: () => setAntAb(true), titulo: 'Ver la antigüedad por ARS' }} />
        <TarjetaCifra c={{ icono: 'triangle-alert', etiqueta: 'Activas sin RNC', valor: d ? nf(sinRnc) : '—', nota: 'sin RNC no se les puede facturar',
          cambio: sinRnc ? { texto: 'Completar', tono: 'aviso' } : undefined }} />
      </section>
      <Lista etiqueta="ARS">
        <BarraLista etiqueta="Buscar ARS">
          <Buscador id="sgBuscar" valor={q} onCambiar={setQ} placeholder="Buscar por nombre o RNC" etiqueta="Buscar ARS" tecla="/" />
        </BarraLista>
        {error && !d ? <Vacio error icono="circle-x" titulo="No se pudo cargar" detalle={String(error)} extra={<Boton tamano="sm" variante="soft" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton>} />
          : !d ? <Cargando clase="p-4" />
            : !items.length ? <Vacio icono="shield-plus" titulo={q ? 'Nada coincide con la búsqueda' : 'No hay ARS en esta vista'} detalle={q ? 'Prueba con otra palabra o con el RNC sin guiones.' : 'Agrega la ARS con «Nueva ARS».'} />
              : <ListaArs items={items} editable={editable} abrir={setForm} alternar={(a) => void alternar(a)} tarifario={setTar} eliminar={(a) => void eliminar(a)} />}
      </Lista>
      <Lotes abierto={lotesAb} ars={d ?? []} editable={editable} onCerrar={() => { setLotesAb(false); recargar(); }} />
      <Antiguedad abierto={antAb} onCerrar={() => setAntAb(false)} onLotes={() => { setAntAb(false); setLotesAb(true); }} />
      <Tarifario ars={tar} editable={editable} onCerrar={() => setTar(null)} />
      <FormArs inicial={form} editable={editable} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); recargar(); }} />
    </Pagina>
  );
}
