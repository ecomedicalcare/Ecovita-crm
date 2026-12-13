import { Link } from 'react-router-dom';
import type { OrigenNotaInfo } from '@ecovita/shared';
import { AccionesCabecera, Icono } from '@/kit';
import { rutaHc } from '../../historia/rutas';
import * as api from './api';

/** Migas y encabezado común: paciente, edad · sexo, documento, origen y, si hay, la nota con su estado. */
export function Cabecera({ o, titulo, ico, nota, extra }: { o: OrigenNotaInfo; titulo: string; ico: string; nota?: React.ReactNode; extra?: React.ReactNode }) {
  const sexo = o.paciente.sexo === 'F' ? 'Femenino' : o.paciente.sexo === 'M' ? 'Masculino' : '';
  return (
    <>
      <nav className="nt-migas" aria-label="Ruta"><Link to={api.rutas.lista}>Notas de evolución</Link><Icono n="chevron-right" />
        <Link to={api.rutas.episodio(o.origen, o.id)}>{o.codigo}</Link>{nota && <><Icono n="chevron-right" /><span>{titulo}</span></>}</nav>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n={ico} /></span> {titulo}</h1>
          <div className="nt-ctx">
            <span className="nt-ctx__c"><Icono n="user-round" /> <b>{o.paciente.nombre}</b></span>
            {(o.paciente.edad || sexo) && <span className="nt-ctx__c"><Icono n="id-card" /> {[o.paciente.edad, sexo].filter(Boolean).join(' · ')}</span>}
            {o.paciente.documento && <span className="nt-ctx__c">{o.paciente.documento}</span>}
            <span className="nt-ctx__c"><Icono n={o.origen === 'evaluacion' ? 'stethoscope' : 'dna'} /> {o.origen === 'evaluacion' ? 'Evaluación' : 'Consulta HC'} <b>{o.codigo}</b></span>
            {nota}
          </div></div>
        <AccionesCabecera celular={[{ ico: 'arrow-left', txt: 'Notas de evolución', href: api.rutas.lista },
          o.origen === 'evaluacion' ? { ico: 'stethoscope', txt: 'Evaluación médica', href: api.rutas.evaluacion(o.id) }
            : { ico: 'dna', txt: 'Historia clínica', href: rutaHc(o.historia_id, o.paciente.id, { consulta: o.id }) }]}>
          <Link className="ck-btn ck-btn--ghost" to={api.rutas.lista}><Icono n="arrow-left" /> Notas de evolución</Link>
          {o.origen === 'evaluacion' ? <Link className="ck-btn ck-btn--ghost" to={api.rutas.evaluacion(o.id)}><Icono n="stethoscope" /> Evaluación médica</Link>
            : <Link className="ck-btn ck-btn--ghost" to={rutaHc(o.historia_id, o.paciente.id, { consulta: o.id })}><Icono n="dna" /> Historia clínica</Link>}
          {extra}
        </AccionesCabecera>
      </header>
    </>
  );
}
