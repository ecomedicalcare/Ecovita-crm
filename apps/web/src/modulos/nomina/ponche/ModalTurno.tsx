import { useEffect, useState } from 'react';
import { DIAS_CORTOS, horasSemana, jornadaDe, turnoSchema, type DiaTurno, type TipoTurno, type TurnoFila } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, Modal, toast, Apilado, useErrores, useCambios } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { Aviso } from '@/components/ecognia/Bloques';

import { APOYO, CAMPOS } from '../clases';
import { guardarTurno } from './api';

/**
 * Crear o editar un turno (pon-1, D1 y D9): fijo de lunes a domingo, rotativo con un ciclo de N días, o guardia de 12 o
 * 24 horas con sus días de descanso. Cada día: entrada, horas y almuerzo. La validación es la de la API (turnoSchema).
 */
type Fila = { trabaja: boolean; entrada: string; horas: string; almuerzo: string };
const fila = (d?: DiaTurno): Fila => ({ trabaja: d?.trabaja ?? false, entrada: d?.entrada ?? '08:00', horas: d?.duracion_min ? String(d.duracion_min / 60) : '8', almuerzo: String(d?.almuerzo_min ?? 60) });
const aDia = (f: Fila): DiaTurno => ({ trabaja: f.trabaja, entrada: f.trabaja ? f.entrada : null, duracion_min: f.trabaja ? Math.round(Number(f.horas || 0) * 60) : null, almuerzo_min: f.trabaja ? Number(f.almuerzo || 0) : 0 });
const TIPOS = [{ valor: 'fijo', etiqueta: 'Fijo' }, { valor: 'rotativo', etiqueta: 'Rotativo' }, { valor: 'guardia', etiqueta: 'Guardia' }];
const semana = () => Array.from({ length: 7 }, (_, i) => fila({ trabaja: i < 5, entrada: '08:00', duracion_min: 540, almuerzo_min: 60 }));

export function ModalTurno({ t, limite, onCerrar }: { t: TurnoFila | 'nuevo' | null; limite: number; onCerrar: () => void }) {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoTurno>('fijo');
  const [dias, setDias] = useState<Fila[]>(semana);
  const [guardia, setGuardia] = useState({ entrada: '07:00', horas: '24', descanso: '2', almuerzo: '60' });
  const [ocupado, setOcupado] = useState(false);
  const cambios = useCambios({ nombre, tipo, dias, guardia }, !!t, t);
  const e = useErrores();
  useEffect(() => {
    if (!t) return;
    const x = t === 'nuevo' ? null : t;
    setNombre(x?.nombre ?? ''); setTipo(x?.tipo ?? 'fijo');
    setDias(x ? x.dias.map(fila) : semana());
    const g = x?.tipo === 'guardia' ? x.dias.find((d) => d.trabaja) : undefined;
    setGuardia({ entrada: g?.entrada ?? '07:00', horas: g?.duracion_min ? String(g.duracion_min / 60) : '24', descanso: String(x?.tipo === 'guardia' ? x.dias.length - 1 : 2), almuerzo: String(g?.almuerzo_min ?? 60) });
  }, [t]);
  if (!t) return null;
  const lista: DiaTurno[] = tipo === 'guardia'
    ? [aDia({ trabaja: true, entrada: guardia.entrada, horas: guardia.horas, almuerzo: guardia.almuerzo }),
      ...Array.from({ length: Math.max(1, Number(guardia.descanso) || 1) }, () => aDia(fila()))]
    : dias.map(aDia);
  const datos = { id: t === 'nuevo' ? undefined : t.id, nombre, tipo, dias: lista };
  const horas = horasSemana({ tipo, dias: lista });
  const cambiarTipo = (v: string) => { setTipo(v as TipoTurno); if (v === 'fijo') setDias(semana()); else if (v === 'rotativo' && dias.length === 7) setDias([fila({ trabaja: true, entrada: '07:00', duracion_min: 480, almuerzo_min: 60 }), fila({ trabaja: true, entrada: '07:00', duracion_min: 480, almuerzo_min: 60 }), fila()]); };
  const poner = (i: number, x: Partial<Fila>) => setDias((a) => a.map((d, j) => (j === i ? { ...d, ...x } : d)));
  const guardar = async () => {
    if (ocupado) return;
    const d = e.validar(turnoSchema.safeParse(datos));
    if (!d) return;
    setOcupado(true);
    try { toast('ok', (await guardarTurno(d)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const num = (v: string, set: (s: string) => void, min: number, max: number, paso = '1') =>
    <Campo claseEntrada="tabular-nums" type="number" inputMode="decimal" min={min} max={max} step={paso} value={v} onChange={(e) => set(e.target.value)} />;
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono="clock" titulo={t === 'nuevo' ? 'Nuevo turno' : 'Editar turno'}
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar turno</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Nombre *" {...e.para('nombre')}><Campo maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Recepción mañana" /></CampoControl>
          <CampoControl etiqueta="Tipo"><Alternar className="self-start" etiqueta="Tipo de turno" opciones={TIPOS} valor={tipo} onCambiar={cambiarTipo} /></CampoControl>
        </div>
        {tipo === 'guardia' ? (
          <div className={CAMPOS}>
            <CampoControl etiqueta="Entrada"><Campo claseEntrada="tabular-nums" type="time" value={guardia.entrada} onChange={(e) => setGuardia({ ...guardia, entrada: e.target.value })} /></CampoControl>
            <CampoControl etiqueta="Duración"><Alternar etiqueta="Duración de la guardia" opciones={[{ valor: '12', etiqueta: '12 horas' }, { valor: '24', etiqueta: '24 horas' }]} valor={guardia.horas} onCambiar={(v) => setGuardia({ ...guardia, horas: v })} /></CampoControl>
            <CampoControl etiqueta="Días de descanso después">{num(guardia.descanso, (v) => setGuardia({ ...guardia, descanso: v }), 1, 6)}</CampoControl>
            <CampoControl etiqueta="Almuerzo (minutos)">{num(guardia.almuerzo, (v) => setGuardia({ ...guardia, almuerzo: v }), 0, 180, '5')}</CampoControl>
          </div>
        ) : (
          <Apilado como="section" aria-label="Días del turno">
            {tipo === 'rotativo' && <p className={APOYO}>Cada fila es un día del ciclo; el ciclo se repite desde el día 1 que elijas al asignarlo.</p>}
            {dias.map((d, i) => {
              const j = jornadaDe(aDia(d));
              return (
                <div key={i} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-5">
                  <Casilla etiqueta={tipo === 'fijo' ? DIAS_CORTOS[i] : `Día ${i + 1}`} ayuda={d.trabaja ? (j.cruza ? `Sale ${j.salida} del día siguiente` : `Sale ${j.salida ?? ''}`) : 'Descansa'}
                    checked={d.trabaja} onCheckedChange={(v) => poner(i, { trabaja: v === true })} />
                  {d.trabaja ? <>
                    <CampoControl etiqueta="Entrada"><Campo claseEntrada="tabular-nums" type="time" value={d.entrada} onChange={(e) => poner(i, { entrada: e.target.value })} /></CampoControl>
                    <CampoControl etiqueta="Horas">{num(d.horas, (v) => poner(i, { horas: v }), 0.5, 24, '0.5')}</CampoControl>
                    <CampoControl etiqueta="Almuerzo (min)">{num(d.almuerzo, (v) => poner(i, { almuerzo: v }), 0, 180, '5')}</CampoControl>
                  </> : <span className="col-span-1 sm:col-span-3" />}
                  {tipo === 'rotativo' && dias.length > 2 ? <Boton tamano="sm" icono="trash-2" onClick={() => setDias((a) => a.filter((_, k) => k !== i))}>Quitar</Boton> : <span />}
                </div>
              );
            })}
            {tipo === 'rotativo' && dias.length < 28 && <Boton tamano="sm" icono="plus" className="self-start" onClick={() => setDias((a) => [...a, fila()])}>Agregar día</Boton>}
          </Apilado>
        )}
        <p className={APOYO}><span className="tabular-nums">{horas}</span> horas de trabajo por semana, sin el almuerzo.</p>
        {horas > limite && <Aviso tono="aviso">Pasa de las {limite} horas de la jornada semanal: lo de más se pagará como horas extra.</Aviso>}
      </Apilado>
    </Modal>
  );
}
