import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { JornadaFila } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Filas, Icono, MiniMedidor, Vacio, abrirMenu, confirmar, fecha, nf, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { pedirEnvio } from '../../evaluaciones/envios/estado';
import { anularJornada, cerrarJornada, claveJornadas, listarJornadas } from './api-jornadas';
import { ModalDetalleJornada } from './ModalDetalleJornada';

const TONO: Record<string, [string, string]> = { programada: ['info', 'Programada'], cerrada: ['ok', 'Cerrada'], anulada: ['danger', 'Anulada'] };

/**
 * Pestaña Jornadas (empresas-4, plan-empresas §3): los operativos de evaluación de la empresa con su avance (citados,
 * atendidos y firmados), el detalle por empleado, los certificados en lote (ZIP y envío a la empresa), cerrar y anular.
 * Se agenda desde Empleados: se eligen los empleados y «Agendar jornada».
 */
export function Jornadas({ id, correo, irEmpleados }: { id: number; correo: boolean; irEmpleados: () => void }) {
  const nav = useNavigate();
  const { puede } = useAuth();
  const { datos, error } = useConsulta(claveJornadas(id), () => listarJornadas(id));
  const [ver, setVer] = useState<number | null>(null);
  const origen = (j: JornadaFila) => ({ todo: true as const, f: { empresa: String(id), jornada: String(j.id), tab: 'finalizado' } });
  const accion = async (fn: () => Promise<{ msg: string }>) => { try { toast('ok', (await fn()).msg); } catch (x) { toast('error', (x as Error).message); } };
  const anular = async (j: JornadaFila) => {
    const r = await confirmar({ title: `¿Anular «${j.nombre}»?`, text: 'Se cancelan las citas que no se han atendido y se anulan sus evaluaciones sin llenar. Lo ya atendido no se toca.',
      icon: 'warning', input: 'text', inputLabel: 'Motivo', inputValidator: (v) => (v.trim().length < 3 ? 'Escribe el motivo.' : null), confirmButtonText: 'Anular jornada' });
    if (r.isConfirmed) await accion(() => anularJornada(id, j.id, String(r.value ?? '')));
  };
  const menu = (el: HTMLElement, j: JornadaFila) => abrirMenu(el, [
    j.firmadas > 0 && { ico: 'download', txt: 'Certificados firmados (ZIP)', fn: () => pedirEnvio({ tipo: 'zip', origen: origen(j) }) },
    j.firmadas > 0 && correo && { ico: 'mail', txt: 'Enviar certificados a la empresa', fn: () => pedirEnvio({ tipo: 'empresas', origen: origen(j) }) },
    { ico: 'calendar', txt: 'Ver ese día en la Agenda', fn: () => nav(`/agenda?fecha=${j.fecha}`) },
    { ico: 'stethoscope', txt: 'Evaluaciones de la empresa', fn: () => nav(`/evaluacion_medica?empresa=${id}`) },
    j.estado === 'programada' && puede('puede_editar_citas') && { ico: 'circle-check', txt: 'Cerrar jornada', fn: () => void accion(() => cerrarJornada(id, j.id)) },
    j.estado === 'programada' && puede('puede_cancelar_citas') && { ico: 'ban', txt: 'Anular jornada', danger: true, fn: () => void anular(j) },
  ]);
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools">
        <p className="m-0 min-w-0 flex-1 basis-56 text-sm text-muted-foreground">Operativos de evaluación en la clínica o en la empresa. Para agendar uno, elige los empleados.</p>
        {puede('puede_crear_citas') && <Boton variante="primary" icono="calendar-plus" onClick={irEmpleados}>Agendar jornada</Boton>}
      </div>
      {error ? <Vacio error icono="circle-x" titulo="No se pudieron cargar las jornadas" detalle={String(error)} />
        : !datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !datos.filas.length ? <Vacio icono="calendar-range" titulo="Sin jornadas todavía" detalle="En Empleados, elige a quiénes evaluar y pulsa «Agendar jornada»."
            extra={puede('puede_crear_citas') ? <Boton variante="primary" tamano="sm" icono="hard-hat" onClick={irEmpleados}>Elegir empleados</Boton> : undefined} />
        : <Filas etiqueta="Jornadas" cols="minmax(14rem, 2fr) minmax(9rem, 1.1fr) minmax(10rem, 1.2fr) minmax(9rem, 1fr) minmax(6rem, .7fr) 5.5rem"
            cabeceras={['Jornada', 'Lugar', 'Servicio y médico', 'Avance', 'Estado']}>
            {datos.filas.map((j) => { const t = TONO[j.estado] ?? ['', j.estado];
              return (
                <div key={j.id} role="row" className="ck-fila">
                  <div className="ck-fila__main ck-rec" role="cell"><span className="ck-rec__t">
                    <button type="button" className="ck-rec__name ck-link text-left" onClick={() => setVer(j.id)}>{j.nombre}</button>
                    <span className="ck-rec__sub tabular-nums">{fecha(j.fecha)} · {j.hora} · {j.minutos} min por turno</span></span></div>
                  <Celda etiqueta="Lugar"><b className="font-semibold">{j.lugar === 'sitio' ? 'En la empresa' : 'En la clínica'}</b>{j.lugar === 'sitio' && j.direccion && <small>{j.direccion}</small>}</Celda>
                  <Celda etiqueta="Servicio y médico"><b className="font-semibold">{j.servicio || '—'}</b><small>{[j.medico, j.tipo_examen].filter(Boolean).join(' · ')}</small></Celda>
                  <Celda etiqueta="Avance"><span className="tabular-nums"><b>{nf(j.atendidos)}</b> de {nf(j.citados)} atendidos · {nf(j.firmadas)} firmadas</span>
                    <MiniMedidor valor={j.firmadas} total={j.citados} /></Celda>
                  <Celda etiqueta="Estado"><span className={`ck-tag ck-tag--${t[0]}`}>{t[1]}</span></Celda>
                  <div className="ck-fila__acts" role="cell">
                    <BotonIcono icono="eye" etiqueta={`Ver los empleados de ${j.nombre}`} onClick={() => setVer(j.id)} />
                    <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => menu(x.currentTarget, j)} />
                  </div>
                </div>); })}
          </Filas>}
      {!!datos?.filas.length && <p className="m-0 flex items-center gap-2 px-1 text-xs text-muted-foreground"><Icono n="info" /> Los certificados salen de las evaluaciones firmadas de cada jornada.</p>}
      <ModalDetalleJornada empresa={id} jornada={ver} onCerrar={() => setVer(null)} />
    </section>
  );
}
