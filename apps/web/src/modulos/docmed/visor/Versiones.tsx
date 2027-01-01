import type { SignosDoc, VersionDoc } from '@ecovita/shared';
import { Cargando, Modal, Vacio, fecha } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { SUB } from '../clases';
import { claveVersiones, versiones } from '../api';

/** Cómo estaba una receta u orden antes de cada corrección (auditoría de seguridad, 1-ene-2027). Solo se lee. */
const SIGNOS: [keyof SignosDoc, string][] = [['peso', 'Peso'], ['talla', 'Talla'], ['ta', 'TA'], ['fc', 'FC'], ['fr', 'FR'], ['temp', 'Temp.'], ['spo2', 'SpO₂']];
const signos = (s: SignosDoc) => SIGNOS.filter(([k]) => s[k]).map(([k, n]) => `${n} ${s[k]}${k === 'peso' ? ` ${s.peso_u ?? 'lb'}` : ''}`).join(' · ');

function Version({ v }: { v: VersionDoc }) {
  const c = v.contenido;
  return (
    <li className="grid gap-4 rounded-lg border border-border p-4">
      <div className="grid gap-2">
        <h3 className="m-0 text-base font-bold">Versión {v.version}</h3>
        <p className={`m-0 ${SUB}`}>Corregida el {v.corregida}{v.por ? ` por ${v.por}` : ''}</p>
      </div>
      <p className="m-0 text-sm">{c.paciente} · {c.medico || 'Sin médico'} · {fecha(c.fecha_emision)}{c.diagnostico ? ` · ${c.diagnostico}` : ''}</p>
      {c.signos && signos(c.signos) && <p className="m-0 text-sm">{signos(c.signos)}</p>}
      {c.medicamentos.length > 0 && <ol className="m-0 grid list-decimal gap-2 pl-6 text-sm">{c.medicamentos.map((m, i) => (
        <li key={i}><b>{m.nombre_medicamento}{m.concentracion ? ` ${m.concentracion}` : ''}</b><br />
          {[m.dosis, m.via_administracion, m.frecuencia, m.duracion, m.cantidad_total, m.instrucciones_esp].filter(Boolean).join(' · ')}</li>))}</ol>}
      {c.cuerpo && <p className="m-0 text-sm break-words whitespace-pre-line">{c.cuerpo}</p>}
    </li>
  );
}

export function Versiones({ id, numero, onCerrar }: { id: number | null; numero: string; onCerrar: () => void }) {
  const q = useConsulta(claveVersiones(id ?? 0), () => versiones(claveVersiones(id ?? 0)), { activa: !!id });
  return (
    <Modal abierto={!!id} onCerrar={onCerrar} titulo="Versiones anteriores" subtitulo={numero} icono="history">
      {q.error ? <Vacio icono="history" titulo="No se pudieron cargar" detalle={q.error} error /> : !q.datos ? <Cargando n={2} />
        : <ul className="m-0 grid list-none gap-6 p-0">{q.datos.rows.map((v) => <Version key={v.version} v={v} />)}</ul>}
    </Modal>
  );
}
