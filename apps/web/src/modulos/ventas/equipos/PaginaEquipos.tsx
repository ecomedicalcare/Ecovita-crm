import { useSearchParams } from 'react-router-dom';
import { AccionesCabecera, Boton, BotonEnlace, CabeceraPagina, Celda, CeldaAcciones, CeldaTitulo, confirmar, EstadoCarga, Fila, Icono, Lista, Pagina, PestanasGoo, Tabla, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { dinero } from '../api';
import { SUB } from '../clases';
import '@/estilos/modulos-propios.css';

/**
 * Ventas › Equipos sin conexión (pos-4, docs/plan-pos.md §3). Muestra:
 * - los equipos del POS que cobran sin internet: estado, última conexión, facturas disponibles y ventas por subir;
 * - lo que van subiendo, en vivo;
 * - lo que la API rechazó («Por revisar»), que sigue guardado en el equipo y se reintenta solo.
 * Revocar un equipo pide «Anular facturas».
 */
interface Equipo { id: number; nombre: string; estado: string; ultima_conexion: string | null; disponibles: number; pendientes?: number }
interface Subida { id: number; numero: string; ncf: string; total: number; estado: string; emitida_en: string; subida_en: string; equipo: string; cajero: string; cita_id: number | null }
interface Revisar { uuid: string; numero: string; total: number; motivo: string; intentos: number; actualizado_en: string; equipo: string }
interface Monitor { equipos: Equipo[]; subidas: Subida[]; revisar: Revisar[]; puede_revocar: boolean }
const CLAVE = '/api/ventas/pos_monitor';
const fh = (f: string | null) => (f ? new Date(f).toLocaleString('es-DO', { dateStyle: 'short', timeStyle: 'short' }) : 'Nunca');

export default function PaginaEquipos() {
  const c = useConsulta(CLAVE, () => api<Monitor>(CLAVE, { cache: 'no-store' }), { mantener: true, cadaMs: 10_000 });
  // La pestaña va en la dirección (?tab=): sobrevive al recargar y se puede compartir, como ?vista= en Ventas
  const [sp, setSp] = useSearchParams(), tab = ['subidas', 'equipos', 'revisar'].includes(sp.get('tab') ?? '') ? sp.get('tab')! : 'subidas', d = c.datos;
  const setTab = (t: string) => setSp((x) => { const n = new URLSearchParams(x); if (t === 'subidas') n.delete('tab'); else n.set('tab', t); return n; }, { replace: true });
  const revocar = async (e: Equipo) => {
    if (!(await confirmar({ title: `¿Revocar «${e.nombre}»?`, text: 'Ya no podrá cobrar sin conexión ni subir ventas con sus números. Lo que tenga sin subir habrá que revisarlo.', confirmButtonText: 'Revocar', icon: 'warning' })).isConfirmed) return;
    try { toast('ok', (await api<{ mensaje: string }>('/api/ventas/pos_equipo_revocar', { method: 'POST', body: JSON.stringify({ id: e.id }) })).mensaje); invalidar(CLAVE); c.recargar(); }
    catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <Pagina>
      <CabeceraPagina icono="cloud-off" titulo="Equipos sin conexión" sub="Los equipos del punto de venta que cobran sin internet y lo que van subiendo. Se actualiza solo."
        acciones={<AccionesCabecera celular={[{ ico: 'arrow-left', txt: 'Ventas', href: '/ventas' }]}><BotonEnlace href="/ventas" icono="arrow-left">Ventas</BotonEnlace>
          <BotonEnlace href="/pos" variante="primary" icono="shopping-cart">Abrir el POS</BotonEnlace></AccionesCabecera>} />
      <EstadoCarga q={c}>{d && <>
        <PestanasGoo activa={tab} onCambiar={setTab} etiqueta="Secciones" pestanas={[
          { valor: 'subidas', etiqueta: 'Subidas', icono: 'cloud-upload', contador: d.subidas.length },
          { valor: 'revisar', etiqueta: 'Por revisar', icono: 'triangle-alert', contador: d.revisar.length, ...(d.revisar.length ? { aviso: 'danger' as const } : {}) },
          ...(d.puede_revocar ? [{ valor: 'equipos', etiqueta: 'Equipos', icono: 'monitor-smartphone', contador: d.equipos.filter((e) => e.estado === 'activo').length }] : [])]} />
        {tab === 'subidas' && <Lista etiqueta="Ventas subidas">
          {!d.subidas.length ? <Vacio icono="cloud-upload" titulo="Todavía no se ha subido nada desde un equipo" detalle="Lo que un equipo venda sin internet aparece aquí al volver la conexión." />
            : <Tabla etiqueta="Ventas subidas" cols="minmax(10rem, 1.2fr) minmax(10rem, 1.2fr) minmax(11rem, 1.2fr) 8rem 7rem" cabeceras={['Factura', 'Equipo · cajero', 'Vendida → subida', { texto: 'Total', num: true }]}>
              {d.subidas.map((s) => <Fila key={s.id}>
                <CeldaTitulo><b>{s.numero}</b><small>{s.ncf || 'e-CF en proceso'}{s.cita_id ? ' · en la Agenda' : ''}</small></CeldaTitulo>
                <Celda etiqueta="Equipo"><b>{s.equipo}</b><small className={SUB}>{s.cajero}</small></Celda>
                <Celda etiqueta="Vendida"><b>{fh(s.emitida_en)}</b><small className={SUB}>subida {fh(s.subida_en)}</small></Celda>
                <Celda etiqueta="Total" num><b>{dinero(s.total)}</b><small className={SUB}>{s.estado === 'pagada' ? 'Pagada' : s.estado}</small></Celda>
                <CeldaAcciones><BotonEnlace href={`/ventas/${s.id}`} tamano="sm" icono="eye">Ver</BotonEnlace></CeldaAcciones>
              </Fila>)}
            </Tabla>}
        </Lista>}
        {tab === 'revisar' && <Lista etiqueta="Por revisar">
          {!d.revisar.length ? <Vacio icono="circle-check" titulo="Nada por revisar" detalle="Todo lo vendido sin conexión se subió bien." />
            : <Tabla etiqueta="Por revisar" cols="minmax(10rem, 1fr) minmax(14rem, 2fr) 9rem 10rem" cabeceras={['Venta', 'Motivo', 'Intentos']}>
              {d.revisar.map((r) => <Fila key={r.uuid}>
                <CeldaTitulo><b>{r.numero || r.uuid.slice(0, 8).toUpperCase()}</b><small>{r.equipo} · {dinero(r.total)}</small></CeldaTitulo>
                <Celda etiqueta="Motivo"><span className="whitespace-normal">{r.motivo}</span></Celda>
                <Celda etiqueta="Intentos"><b>{r.intentos}</b><small className={SUB}>último {fh(r.actualizado_en)}</small></Celda>
                <CeldaAcciones><Insignia tono="aviso">Sigue en el equipo</Insignia></CeldaAcciones>
              </Fila>)}
            </Tabla>}
          <p className={cn(SUB, 'm-0 flex gap-1 p-4 [&>svg]:mt-0.5 [&>svg]:flex-none')}><Icono n="info" /> Estas ventas siguen guardadas en el equipo y se reintentan solas. Corrige la causa (por ejemplo, el permiso del cajero) y se suben en el próximo intento.</p>
        </Lista>}
        {tab === 'equipos' && <Lista etiqueta="Equipos">
          {!d.equipos.length ? <Vacio icono="monitor-smartphone" titulo="No hay equipos activados" detalle="Se activan desde el POS: ⋯ › Sin conexión." />
            : <Tabla etiqueta="Equipos" cols="minmax(12rem, 1.4fr) minmax(10rem, 1fr) minmax(9rem, 1fr) 8rem" cabeceras={['Equipo', 'Última conexión', { texto: 'Facturas disponibles', num: true }]}>
              {d.equipos.map((e) => <Fila key={e.id}>
                <CeldaTitulo><b>{e.nombre}</b><Insignia tono={e.estado === 'activo' ? 'ok' : 'peligro'} className="self-start">{e.estado === 'activo' ? 'Activo' : 'Revocado'}</Insignia></CeldaTitulo>
                <Celda etiqueta="Última conexión"><b>{fh(e.ultima_conexion)}</b></Celda>
                <Celda etiqueta="Disponibles" num><b>{e.disponibles.toLocaleString('es-DO')}</b>{!!e.pendientes && <small className={SUB}>{e.pendientes} por subir</small>}</Celda>
                <CeldaAcciones>{e.estado === 'activo' && <Boton variante="ghost" tamano="sm" icono="ban" onClick={() => void revocar(e)}>Revocar</Boton>}</CeldaAcciones>
              </Fila>)}
            </Tabla>}
        </Lista>}
      </>}</EstadoCarga>
    </Pagina>
  );
}
