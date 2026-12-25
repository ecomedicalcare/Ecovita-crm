import type { EstadoCaja, SesionCaja } from '@ecovita/shared';
import { BarraHerramientas, Boton, BotonIcono, Celda, CeldaAcciones, CeldaTitulo, Fila, Icono, Lista, Tabla, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import * as api from '../api';
import { SUB, TITULO } from '../clases';
import { colsCaja } from './columnas';

/**
 * ag-2 · Lo que espera al supervisor (decisiones de Carlos, 27-nov):
 * - turnos **por aprobar** (la diferencia pasó la tolerancia): «Aprobar» o «Pedir reconteo» (no el propio);
 * - turnos **en revisión** (reabiertos o con reconteo): «Contar y cerrar»;
 * - turnos **de otros abiertos** (o el propio de ayer, H6): «Cerrar turno», contando sin ver lo esperado.
 */
const fh = (f: string) => new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });
type Contar = { id: number; numero: string; fondo: number };

export function Pendientes({ d, contar, recargar }: { d: EstadoCaja; contar: (t: Contar) => void; recargar: () => void }) {
  const pend = d.pendientes ?? [], abiertas = d.abiertas;
  if (!pend.length && !abiertas.length) return null;
  const decidir = async (h: SesionCaja, accion: 'aprobar' | 'reconteo') => {
    const r = await confirmar({ title: accion === 'aprobar' ? `¿Aprobar la diferencia de ${h.numero}?` : `¿Pedir reconteo de ${h.numero}?`, input: 'text',
      inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: accion === 'aprobar' ? 'Aprobar' : 'Pedir reconteo',
      inputValidator: (v) => (String(v ?? '').trim().length < 5 ? 'Escribe el motivo.' : null) });
    if (r.isConfirmed) try { toast('ok', (await api.aprobarCaja(h.id, accion, String(r.value))).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <Lista etiqueta="Turnos por revisar">
      <BarraHerramientas><h2 className={TITULO}><Icono n="shield-check" /> Por revisar</h2></BarraHerramientas>
      <Tabla etiqueta="Turnos por revisar" cols={colsCaja} cabeceras={['Turno', 'Estado', { texto: 'Efectivo esperado / contado', num: true }, 'Diferencia']}>
        {pend.map((h) => <Fila key={h.id}>
          <CeldaTitulo><b>{h.numero}</b><small>{h.usuario} · {fh(h.abierta_en)}</small></CeldaTitulo>
          <Celda etiqueta="Estado"><Insignia tono={h.estado === 'por_aprobar' ? 'aviso' : 'info'}>{h.estado === 'por_aprobar' ? 'Por aprobar' : 'En revisión'}</Insignia>{h.notas_cierre && <small className={`${SUB} whitespace-normal`}>{h.notas_cierre}</small>}</Celda>
          <Celda etiqueta="Efectivo" num><b>{h.estado === 'revision' ? 'Por contar' : `${api.dinero(h.esperado_efectivo ?? 0)} / ${api.dinero(h.contado_efectivo ?? 0)}`}</b></Celda>
          <Celda etiqueta="Diferencia">{h.estado === 'revision' ? <span className={SUB}>Por contar</span> : <Insignia tono="peligro">{`${(h.diferencia ?? 0) > 0 ? '+' : '−'}${api.dinero(Math.abs(h.diferencia ?? 0))}`}</Insignia>}</Celda>
          <CeldaAcciones>{h.estado === 'revision'
            ? <Boton variante="ghost" tamano="sm" icono="calculator" onClick={() => contar({ id: h.id, numero: h.numero, fondo: h.fondo })}>Contar y cerrar</Boton>
            : d.puede_reabrir && (h.usuario_id !== d.uid || d.aprueba_propio) && <><BotonIcono icono="check" etiqueta={`Aprobar la diferencia de ${h.numero}`} onClick={() => void decidir(h, 'aprobar')} />
              <BotonIcono icono="rotate-ccw" etiqueta={`Pedir reconteo de ${h.numero}`} onClick={() => void decidir(h, 'reconteo')} /></>}</CeldaAcciones>
        </Fila>)}
        {abiertas.map((x) => <Fila key={`a${x.id}`}>
          <CeldaTitulo><b>{x.numero}</b><small>{x.usuario} · desde {fh(x.abierta_en)}</small></CeldaTitulo>
          <Celda etiqueta="Estado"><Insignia tono={x.de_ayer ? 'peligro' : 'ok'}>{x.de_ayer ? 'Abierto desde ayer' : 'Abierto'}</Insignia></Celda>
          <Celda etiqueta="Efectivo" num><span className={SUB}>Al cerrar</span></Celda><Celda etiqueta="Diferencia"><span className={SUB}>Al cerrar</span></Celda>
          <CeldaAcciones><Boton variante="ghost" tamano="sm" icono="lock" onClick={() => contar({ id: x.id, numero: x.numero, fondo: x.fondo })}>Cerrar turno</Boton></CeldaAcciones>
        </Fila>)}
      </Tabla>
    </Lista>
  );
}
