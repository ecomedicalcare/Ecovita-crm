import { useMemo, useState } from 'react';
import type { DatosHonorarios, MedicoHonorarios, ReglaHonorarioFila } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Vacio } from '@/kit';
import { APOYO } from '../clases';
import { Bloque } from '../ponche/Horarios';
import { ModalAcuerdo } from './ModalAcuerdo';
import { ModalHistorial } from './ModalHistorial';
import { ModalRegla, type ReglaAbierta } from './ModalRegla';
import { ReglasTabla, fechaCorta } from './ReglasTabla';

/**
 * Honorarios › Acuerdos (hon-1a, docs/propuesta-hon1.md): la tabla de la clínica, cada médico con su acuerdo y las
 * excepciones de cada uno. Gana la regla más precisa (H2); el simulador dice cuál se aplicó.
 */
const ESTADO: Record<MedicoHonorarios['estado'], string> = { propio: 'Acuerdo propio', clinica: 'Tabla de la clínica', no_cobra: 'No cobra honorarios' };

export function Acuerdos({ d }: { d: DatosHonorarios }) {
  const [regla, setRegla] = useState<ReglaAbierta | null>(null);
  const [acuerdo, setAcuerdo] = useState<MedicoHonorarios | null>(null);
  const [hist, setHist] = useState<{ id: number; nombre: string } | null>(null);
  const nombres = useMemo(() => new Map(d.medicos.map((m) => [m.medico_id, m.nombre])), [d.medicos]);
  const ed = d.editar;
  const editarRegla = (r: ReglaHonorarioFila) => setRegla({ regla: r, medico: r.medico_id ? { id: r.medico_id, nombre: nombres.get(r.medico_id) ?? 'el médico' } : null });
  return (
    <div className="ck-apilado">
      <Bloque titulo="Tabla de la clínica" icono="percent" accion={<span className="flex flex-wrap gap-2">
        <Boton tamano="sm" icono="history" onClick={() => setHist({ id: 0, nombre: 'la tabla de la clínica' })}>Historial</Boton>
        {ed && <Boton tamano="sm" icono="plus" onClick={() => setRegla({ medico: null, regla: null })}>Nueva regla</Boton>}</span>}>
        {d.clinica.length ? <ReglasTabla etiqueta="Reglas de la clínica" reglas={d.clinica} hoy={d.hoy} editar={ed} onEditar={editarRegla} />
          : <Vacio icono="percent" titulo="Todavía no hay reglas" detalle={ed ? 'Empiece por una regla general («Todos los servicios») y agregue las familias que pagan distinto.' : undefined} />}
      </Bloque>
      <Bloque titulo="Médicos" icono="stethoscope">
        {d.medicos.length ? <Tabla etiqueta="Acuerdos de los médicos" cols={`minmax(12rem, 1.6fr) minmax(10rem, 1.2fr) minmax(10rem, 1.2fr) minmax(7rem, .8fr)${ed ? ' 8.5rem' : ' 3.5rem'}`}
          cabeceras={['Médico', 'Acuerdo', 'Cómo cobra', 'Excepciones']}>
          {d.medicos.map((m) => <div key={m.medico_id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{m.nombre}</b>{m.especialidad && <small className="block text-muted-foreground">{m.especialidad}</small>}</div>
            <Celda etiqueta="Acuerdo">{ESTADO[m.estado]}{m.acuerdo && <small className="block text-muted-foreground">desde el {fechaCorta(m.acuerdo.desde)}</small>}</Celda>
            <Celda etiqueta="Cómo cobra">{!m.acuerdo || m.acuerdo.persona === 'fisica' ? 'Persona física' : `Sociedad · ${m.acuerdo.rnc}`}</Celda>
            <Celda etiqueta="Excepciones"><span className="tabular-nums">{m.excepciones || '—'}</span></Celda>
            <div className="ck-fila__acts" role="cell">
              {ed && <BotonIcono icono="pencil" etiqueta={`Acuerdo de ${m.nombre}`} onClick={() => setAcuerdo(m)} />}
              {ed && m.estado !== 'no_cobra' && <BotonIcono icono="plus" etiqueta={`Agregar excepción a ${m.nombre}`} onClick={() => setRegla({ medico: { id: m.medico_id, nombre: m.nombre }, regla: null })} />}
              <BotonIcono icono="history" etiqueta={`Historial de ${m.nombre}`} onClick={() => setHist({ id: m.medico_id, nombre: m.nombre })} />
            </div>
          </div>)}
        </Tabla> : <Vacio icono="stethoscope" titulo="No hay médicos activos" detalle="Se registran en el módulo Médicos." />}
      </Bloque>
      <Bloque titulo="Excepciones por médico" icono="user-cog">
        {d.excepciones.length ? <ReglasTabla etiqueta="Excepciones por médico" reglas={d.excepciones} hoy={d.hoy} editar={ed} medicos={nombres} onEditar={editarRegla} />
          : <p className={`${APOYO} p-4`}>Ningún médico tiene excepciones: todos usan la tabla de la clínica.{ed ? ' Se agregan con el botón + de cada médico.' : ''}</p>}
      </Bloque>
      <ModalRegla abierta={regla} d={d} onCerrar={() => setRegla(null)} />
      <ModalAcuerdo m={acuerdo} d={d} onCerrar={() => setAcuerdo(null)} />
      <ModalHistorial de={hist} onCerrar={() => setHist(null)} />
    </div>
  );
}
