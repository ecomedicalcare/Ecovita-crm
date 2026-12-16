import { NOMBRE_ESTADO_DIA, NOMBRE_MARCA, type AjusteFila, type DispositivoFila, type EstadoDia } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { BotonIcono, Celda, Icono, Tabla, Vacio, confirmar, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { TITULO } from '../clases';
import { CLAVE_HOY, hoy, revisarAjuste, revisarDispositivo } from './api';
import { pedirNota } from './nota';

/**
 * Ponche › Hoy (pon-2a, D10): quién trabaja, quién llegó tarde y quién falta, más lo que espera revisión (teléfonos nuevos y
 * correcciones). Se actualiza al volver a la pestaña; las cifras son del día en Santo Domingo.
 */
const TONO: Partial<Record<EstadoDia, string>> = { tarde: 'text-aviso-texto', ausente: 'text-destructive-texto', presente: 'text-ok-texto' };
const hora = (h: string) => new Date(`${h}:00`).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });
const fechaHora = (h: string) => new Date(`${h}:00`).toLocaleString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const ACC = ' minmax(6rem, auto)';

export function Hoy() {
  const { datos: d, error } = useConsulta(CLAVE_HOY, hoy);
  if (error && !d) return <Aviso tono="peligro">{error}</Aviso>;
  if (!d) return <div className="ck-card ck-lista" aria-busy="true"><Vacio icono="clock" titulo="Cargando…" /></div>;
  const hacer = async (p: Promise<{ mensaje: string }>) => { try { toast('ok', (await p).mensaje); } catch (e) { toast('error', (e as Error).message); } };
  const rechazar = async (a: AjusteFila) => { const n = await pedirNota(a.nombre); if (n) await hacer(revisarAjuste(a.id, false, n)); };
  // BTN-005: aprobar o rechazar un teléfono pide confirmación (aprobarlo deja fuera el anterior)
  const telefono = async (x: DispositivoFila, aprobar: boolean) => {
    const r = await confirmar(aprobar
      ? { title: `¿Aprobar el teléfono de ${x.nombre}?`, text: 'Podrá marcar desde él. Si tenía otro aprobado, ese deja de marcar.', icon: 'question', confirmButtonText: 'Aprobar' }
      : { title: `¿Rechazar el teléfono de ${x.nombre}?`, text: 'No podrá marcar desde ese teléfono.', icon: 'warning', confirmButtonText: 'Rechazar' });
    if (r.isConfirmed) await hacer(revisarDispositivo(x.id, aprobar));
  };
  const cuenta = (e: EstadoDia[]) => d.personas.filter((p) => e.includes(p.estado)).length;
  return (
    <section className="ck-apilado">
      <p className="text-sm text-muted-foreground">
        {nf(cuenta(['presente', 'tarde', 'almuerzo']))} trabajando · {nf(cuenta(['tarde']))} llegaron tarde · {nf(cuenta(['ausente']))} no han llegado
        {d.sin_revisar > 0 && ` · ${nf(d.sin_revisar)} marcas sin internet por revisar (en Marcas)`}
      </p>
      {d.topes.length > 0 && <Aviso tono={d.topes.some((t) => t.aviso === 'pasado') ? 'peligro' : 'aviso'} titulo="Horas extra del trimestre">
        {d.topes.map((t) => `${t.nombre}: ${nf(t.horas)} h${t.aviso === 'pasado' ? ' (llegó al tope)' : ''}`).join(' · ')}. La ley pide avisar al Ministerio de Trabajo; no se bloquea nada.
      </Aviso>}
      {d.dispositivos.length > 0 && <section className="ck-card ck-lista" aria-label="Teléfonos por aprobar">
        <div className="ck-lista__tools"><h2 className={TITULO}><Icono n="smartphone" /> Teléfonos por aprobar</h2></div>
        <Tabla etiqueta="Teléfonos por aprobar" cols={`minmax(12rem, 1.6fr) minmax(10rem, 1.2fr) minmax(10rem, 1.2fr)${ACC}`} cabeceras={['Persona', 'Teléfono', 'Pedido']} acciones>
          {d.dispositivos.map((x) => <div key={x.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{x.nombre}</b></div>
            <Celda etiqueta="Teléfono">{x.equipo ?? '—'}</Celda>
            <Celda etiqueta="Pedido"><span className="tabular-nums">{fechaHora(x.creado_en)}</span></Celda>
            <div className="ck-fila__acts" role="cell">
              <BotonIcono icono="check" etiqueta={`Aprobar el teléfono de ${x.nombre}`} onClick={() => void telefono(x, true)} />
              <BotonIcono icono="x" etiqueta={`Rechazar el teléfono de ${x.nombre}`} onClick={() => void telefono(x, false)} /></div>
          </div>)}
        </Tabla>
      </section>}
      {d.ajustes.length > 0 && <section className="ck-card ck-lista" aria-label="Correcciones por revisar">
        <div className="ck-lista__tools"><h2 className={TITULO}><Icono n="pencil" /> Correcciones por revisar</h2></div>
        <Tabla etiqueta="Correcciones por revisar" cols={`minmax(12rem, 1.4fr) minmax(10rem, 1.2fr) minmax(12rem, 2fr)${ACC}`} cabeceras={['Persona', 'Marca', 'Motivo']} acciones>
          {d.ajustes.map((a) => <div key={a.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{a.nombre}</b></div>
            <Celda etiqueta="Marca">{NOMBRE_MARCA[a.tipo]}<small className="block tabular-nums text-muted-foreground">{fechaHora(a.hora)}</small></Celda>
            <Celda etiqueta="Motivo">{a.motivo}</Celda>
            <div className="ck-fila__acts" role="cell">{a.suyo ? <small className="text-muted-foreground">Tuya: la revisa otra persona</small> : <>
              <BotonIcono icono="check" etiqueta={`Aprobar la corrección de ${a.nombre}`} onClick={() => void hacer(revisarAjuste(a.id, true))} />
              <BotonIcono icono="x" etiqueta={`Rechazar la corrección de ${a.nombre}`} onClick={() => void rechazar(a)} /></>}</div>
          </div>)}
        </Tabla>
      </section>}
      <section className="ck-card ck-lista" aria-label="Asistencia de hoy">
        <div className="ck-lista__tools"><h2 className={TITULO}><Icono n="users-round" /> Asistencia de hoy</h2></div>
        {d.personas.length ? <Tabla etiqueta="Asistencia de hoy" cols="minmax(12rem, 1.6fr) minmax(10rem, 1.2fr) minmax(8rem, 1fr) minmax(12rem, 2fr)" cabeceras={['Persona', 'Turno de hoy', 'Estado', 'Marcas']} acciones={false}>
          {d.personas.map((p) => <div key={p.empleado_id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{p.nombre}</b></div>
            <Celda etiqueta="Turno de hoy">{p.entrada ? <span className="tabular-nums">{p.entrada}–{p.salida}</span> : <span className="text-muted-foreground">{p.turno ? 'Descansa' : p.medico ? 'El de la Agenda' : 'Sin turno'}</span>}</Celda>
            <Celda etiqueta="Estado"><span className={TONO[p.estado]}>{NOMBRE_ESTADO_DIA[p.estado]}{p.tarde_min > 0 && ` (${nf(p.tarde_min)} min)`}</span></Celda>
            <Celda etiqueta="Marcas"><span className="tabular-nums">{p.marcas.length ? p.marcas.map((m) => `${NOMBRE_MARCA[m.tipo]} ${hora(m.hora)}`).join(' · ') : '—'}</span></Celda>
          </div>)}
        </Tabla> : <Vacio icono="users-round" titulo="No hay personal activo" />}
      </section>
    </section>
  );
}
