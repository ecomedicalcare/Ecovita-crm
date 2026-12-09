import { useEffect, useState } from 'react';
import type { CrearJornada, ResultadoJornada } from '@ecovita/shared';
import { Alternar, Boton, Modal, plural, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_OPCIONES, opciones } from '../../agenda/api';
import { crearJornada } from './api-jornadas';
import { CAMPOS, ERROR } from '../clases';

type Choques = Extract<ResultadoJornada, { ok: false }>;
const manana = () => { const d = new Date(Date.now() + 86_400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fin = (hora: string, n: number, min: number, sim: number) => {
  const [h, m] = hora.split(':').map(Number), t = (h ?? 0) * 60 + (m ?? 0) + Math.ceil(n / Math.max(1, sim)) * min;
  return t >= 1440 ? null : `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/**
 * Agendar una jornada (empresas-4): fecha, hora y duración de cada turno, en la clínica o en la empresa, médico, servicio
 * y tipo de examen. Crea una cita por empleado (consecutivas) y, si se marca, su evaluación «solicitada». Si el médico ya
 * tiene citas a esas horas, lo dice y deja «agendar de todos modos» a quien puede agendar sobrecupo.
 */
export function ModalJornada({ empresa, direccion, pacientes, tipos, evaluar, abierto, onCerrar, onCreada }: {
  empresa: number; direccion: string; pacientes: { id: number; nombre: string }[]; tipos: { clave: string; nombre: string }[];
  evaluar: boolean; abierto: boolean; onCerrar: () => void; onCreada: (id: number) => void;
}) {
  const { datos: op } = useConsulta(CLAVE_OPCIONES, opciones, { activa: abierto });
  const [f, setF] = useState({ nombre: '', fecha: manana(), hora: '08:00', minutos: 15, simultaneos: 1, lugar: 'clinica' as 'clinica' | 'sitio',
    direccion, medico_id: 0, item_id: 0, tipo_examen: '', notas: '', evaluaciones: evaluar });
  const [choques, setChoques] = useState<Choques | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) { setChoques(null); setError(''); } }, [abierto]);
  const poner = (x: Partial<typeof f>) => { setF({ ...f, ...x }); setChoques(null); };
  const hasta = fin(f.hora, pacientes.length, f.minutos, f.simultaneos);

  const guardar = async (forzar = false) => {
    setError('');
    if (!f.medico_id || !f.item_id) return setError('Elige el médico y el servicio.');
    if (f.lugar === 'sitio' && !f.direccion.trim()) return setError('Escribe la dirección donde se hace la jornada.');
    setOcupado(true);
    try {
      const d: CrearJornada = { ...f, minutos: Number(f.minutos), simultaneos: Number(f.simultaneos), pacientes: pacientes.map((p) => p.id), forzar };
      const r = await crearJornada(empresa, d);
      if (!r.ok) return setChoques(r);
      toast('ok', r.msg); onCreada(r.id);
    } catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  };

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} icono="calendar-range" titulo="Agendar jornada" tamano="lg"
      subtitulo={`${plural(pacientes.length, 'empleado')} · una cita para cada uno, una detrás de otra.`}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton>
        {choques && op?.perm.sobrecupo && <Boton variante="danger-ghost" icono="calendar-plus" ocupado={ocupado} onClick={() => void guardar(true)}>Agendar de todos modos</Boton>}
        <Boton variante="primary" icono="calendar-check" ocupado={ocupado} disabled={!hasta || !pacientes.length} onClick={() => void guardar()}>Agendar {plural(pacientes.length, 'cita')}</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <Alternar etiqueta="Dónde se hace" valor={f.lugar} onCambiar={(v) => poner({ lugar: v as 'clinica' | 'sitio' })}
          opciones={[{ valor: 'clinica', etiqueta: 'En la clínica', icono: 'hospital' }, { valor: 'sitio', etiqueta: 'En la empresa', icono: 'building-2' }]} />
        <div className={CAMPOS}>
          <label className="ck-field sm:col-span-2"><span className="ck-label">Nombre (opcional)</span>
            <input className="ck-input" maxLength={120} placeholder="Periódico 2027, Pre-empleo planta norte…" value={f.nombre} onChange={(x) => poner({ nombre: x.target.value })} /></label>
          {f.lugar === 'sitio' && <label className="ck-field sm:col-span-2"><span className="ck-label">Dirección de la jornada</span>
            <input className="ck-input" maxLength={255} required value={f.direccion} onChange={(x) => poner({ direccion: x.target.value })} /></label>}
          <label className="ck-field"><span className="ck-label">Fecha</span><input type="date" className="ck-input" required value={f.fecha} onChange={(x) => poner({ fecha: x.target.value })} /></label>
          <label className="ck-field"><span className="ck-label">Hora de inicio</span><input type="time" className="ck-input" required value={f.hora} onChange={(x) => poner({ hora: x.target.value })} /></label>
          <label className="ck-field"><span className="ck-label">Minutos por turno</span>
            <input type="number" inputMode="numeric" min={5} max={120} step={5} className="ck-input" value={f.minutos} onChange={(x) => poner({ minutos: Number(x.target.value) })} /></label>
          <label className="ck-field"><span className="ck-label">Empleados a la vez</span>
            <input type="number" inputMode="numeric" min={1} max={20} className="ck-input" value={f.simultaneos} onChange={(x) => poner({ simultaneos: Number(x.target.value) })} /></label>
          <label className="ck-field"><span className="ck-label">Médico</span>
            <select className="ck-select w-full" required value={f.medico_id} onChange={(x) => poner({ medico_id: Number(x.target.value) })}>
              <option value={0}>Elige…</option>{op?.medicos.map((m) => <option key={m.id} value={m.id}>{`${m.titulo} ${m.nombre} ${m.apellido}`.trim()}</option>)}</select></label>
          <label className="ck-field"><span className="ck-label">Servicio</span>
            <select className="ck-select w-full" required value={f.item_id} onChange={(x) => poner({ item_id: Number(x.target.value) })}>
              <option value={0}>Elige…</option>{op?.estudios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
          <label className="ck-field"><span className="ck-label">Tipo de examen</span>
            <select className="ck-select w-full" value={f.tipo_examen} onChange={(x) => poner({ tipo_examen: x.target.value })}>
              <option value="">Sin indicar</option>{tipos.map((t) => <option key={t.clave} value={t.clave}>{t.nombre}</option>)}</select></label>
          <label className="ck-field"><span className="ck-label">Notas</span><input className="ck-input" maxLength={1000} value={f.notas} onChange={(x) => poner({ notas: x.target.value })} /></label>
        </div>
        {evaluar && <Casilla checked={f.evaluaciones} onCheckedChange={(v) => poner({ evaluaciones: v === true })} etiqueta="Crear la evaluación de cada empleado"
          ayuda="Queda «solicitada», con el motivo y los datos laborales llenos, lista para que el médico la complete." />}
        <p className="m-0 text-sm text-muted-foreground">{hasta ? `De ${f.hora} a ${hasta}. Las citas van a costo 0: la jornada la paga la empresa.` : 'La jornada no cabe en el día: empieza más temprano, acorta los turnos o atiende a más a la vez.'}</p>
        {choques && <Aviso tono="aviso" titulo={choques.msg}>
          {choques.choques.length > 0 && <ul className="m-0 grid gap-0.5 pl-4">{choques.choques.slice(0, 8).map((c) => <li key={c.hora + c.nombre}><b className="tabular-nums">{c.hora}</b> {c.nombre}: choca con {c.con}</li>)}
            {choques.choques.length > 8 && <li>y {plural(choques.choques.length - 8, 'turno')} más.</li>}</ul>}
          {!op?.perm.sobrecupo && <p className="m-0">Cambia la hora o el médico (agendar encima pide «Agendar sobrecupo»).</p>}
        </Aviso>}
        {error && <p className={ERROR} role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
