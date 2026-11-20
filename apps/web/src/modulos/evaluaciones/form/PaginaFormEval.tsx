import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SECCIONES_EVAL } from '@ecovita/shared';
import { Boton, Icono, confirmar, fecha, iniciales, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { crm } from '../api';
import { eliminarUno } from '../acciones';
import { claveForm, guardar as guardarApi, leerForm } from './api';
import { estadoSec } from './avance';
import { Barra, Indice } from './Indice';
import { Personales, Familiares, Medicamentos, Habitos, Epidemiologicos } from './secciones/Antecedentes';
import { Cierre } from './secciones/Cierre';
import { Estudios, Examen } from './secciones/Clinica';
import { Conclusion } from './secciones/Conclusion';
import { Diagnostico } from './secciones/Diagnostico';
import { Datos, Gineco, Vacunas } from './secciones/Generales';
import { Laborales } from './secciones/Laborales';
import { Motivo } from './secciones/Motivo';
import { Quirurgicos } from './secciones/Quirurgicos';
import { Vision } from './secciones/Vision';
import { Antropo } from './secciones/Antropo';
import { Audio } from './secciones/Audio';
import { Espiro } from './secciones/Espiro';
import { Signos } from './secciones/Vitales';
import { useFormEval } from './useFormEval';
import './form.css';
import './form-2.css';
import './form-3.css';
import './form-4.css';
import './form-5.css';

/**
 * Formulario de la evaluación (evaluacion-medica.php): /evaluacion_medica/nueva?paciente_id=N, /evaluacion_medica/:id (ver)
 * y /evaluacion_medica/:id/editar. Solo lectura de verdad si está finalizada o anulada; Ctrl+S guarda el borrador; al
 * salir con cambios el navegador pregunta; al finalizar avisa qué secciones quedaron incompletas.
 */
export default function PaginaFormEval() {
  const { id: idTxt } = useParams(), [sp] = useSearchParams(), nav = useNavigate();
  const id = Number(idTxt) || 0, editar = location.pathname.endsWith('/editar'), pid = Number(sp.get('paciente_id')) || 0;
  const k = claveForm(id, pid, editar);
  const { datos: d, error, recargar } = useConsulta(k, () => leerForm(k));
  const f = useFormEval(d);
  const [ocupado, setOcupado] = useState(false);

  const guardar = async (estado: 'borrador' | 'finalizado') => {
    if (!d || f.ro || ocupado) return;
    if (estado === 'finalizado') {
      const pend = SECCIONES_EVAL.filter(([s]) => ['is-empty', 'is-half'].includes(estadoSec(f.prog.sec[s], s)[0])).map(([, t]) => t).slice(0, 6);
      const r = await confirmar({ title: '¿Finalizar evaluación?', icon: 'question', confirmButtonText: 'Sí, finalizar', confirmButtonColor: '#059669', cancelButtonText: 'Revisar antes',
        html: `Quedará registrada como <b>Finalizada</b>, empezará a contar su vigencia y podrás descargar el PDF.${pend.length ? `<div class="ev-swal-pend"><b>Avance ${f.prog.pct}%.</b> Secciones incompletas:<br>${pend.join(' · ')}</div>` : ''}` });
      if (!r.isConfirmed) return;
    }
    setOcupado(true);
    try {
      const r = await guardarApi(f.pedido(estado));
      f.setSucio(false); toast('ok', r.msg);
      if (!id || estado === 'finalizado') nav(`/evaluacion_medica/${r.id}${estado === 'borrador' ? '/editar' : ''}`, { replace: true }); else void recargar();
    } catch (e) { toast('error', (e as Error).message || 'No se pudo guardar.'); }
    finally { setOcupado(false); }
  };
  useEffect(() => { // Ctrl+S = guardar borrador
    const t = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void guardar('borrador'); } };
    document.addEventListener('keydown', t); return () => document.removeEventListener('keydown', t);
  });

  if (error) return <div className="ck-page"><div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo abrir la evaluación</div>
    <div className="ck-empty__s">{String(error)}</div><Link className="ck-btn ck-btn--ghost" to="/evaluacion_medica">Volver a evaluaciones</Link></div></div>;
  if (!d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const p = d.paciente, nombre = `${p.nombre} ${p.apellido}`.trim(), fin = d.estado === 'finalizado';
  const est = d.estado === 'finalizado' ? ['ok', 'circle-check', 'Finalizada'] : d.estado === 'borrador' ? ['warn', 'hourglass', 'Borrador'] : d.estado === 'anulado' ? ['danger', 'ban', 'Anulada'] : ['info', 'file-plus-2', 'Nueva'];
  const cancelar = async () => { if (f.sucio && !(await confirmar({ title: '¿Salir sin guardar?', text: 'Los cambios se perderán.', icon: 'warning', confirmButtonText: 'Salir' })).isConfirmed) return; f.setSucio(false); nav('/evaluacion_medica'); };
  return (
    <div className={`ck-page ev-page${f.ro ? ' is-ro' : ''}`} style={{ ['--ck-acc' as string]: '#2563eb', ['--ck-acc2' as string]: '#60a5fa' }}>
      <nav className="ev-crumb" aria-label="Ubicación"><Link to="/evaluacion_medica"><Icono n="arrow-left" /> Evaluaciones</Link><span>/</span>
        <Link to={`/pacientes/${p.id}`}>{nombre}</Link><span>/</span><span>{d.codigo || 'Nueva evaluación'}</span></nav>
      <section className={`ev-hero ev-hero--${p.sexo === 'F' ? 'f' : p.sexo === 'M' ? 'm' : 'o'}`}>
        <div className="ev-hero__main">
          <div className="ev-hero__avatar">{iniciales(nombre)}</div>
          <div className="ev-hero__t"><div className="ev-hero__kicker"><Icono n="stethoscope" /> Evaluación médica general {d.codigo && <span className="ck-code">{d.codigo}</span>}</div>
            <h1 className="ev-hero__name">{nombre}</h1>
            <div className="ev-hero__chips">
              <span><Icono n="cake" /> {p.fecha_nacimiento ? fecha(p.fecha_nacimiento) : '—'} · {p.edad ?? '—'} años</span>
              {(p.cedula || p.pasaporte) && <span><Icono n="id-card" /> {p.cedula || p.pasaporte}</span>}
              {p.telefono && <span><Icono n="phone" /> {p.telefono}</span>}
            </div></div>
          <div className="ev-hero__status"><span className={`ck-tag ck-tag--${est[0]} ev-tag-lg`}><Icono n={est[1]!} /> {est[2]}</span>
            {fin && d.fecha_vencimiento && <span className={`ev-vig ev-vig--${(d.dias_restantes ?? 0) < 0 ? 'vencida' : (d.dias_restantes ?? 0) <= 15 ? 'porvencer' : 'vigente'}`}><Icono n="timer" /> vence {fecha(d.fecha_vencimiento)}</span>}</div>
        </div>
        <div className="ev-hero__acts">
          {fin && <a className="ck-btn ck-btn--ghost ck-btn--sm" href={crm.pdf(id)} target="_blank" rel="noopener"><Icono n="file-text" /> Ver PDF</a>}
          {fin && <a className="ck-btn ck-btn--soft ck-btn--sm" href={crm.pdf(id, true)} target="_blank" rel="noopener"><Icono n="file-down" /> Descargar PDF</a>}
          {fin && <a className="ck-btn ck-btn--ghost ck-btn--sm" href={crm.notas(id)} target="_blank" rel="noopener"><Icono n="notebook-pen" /> Nota de evolución</a>}
          {id > 0 && f.ro && d.perm.crear && d.estado !== 'anulado' && <Link className="ck-btn ck-btn--primary ck-btn--sm" to={`/evaluacion_medica/${id}/editar`}><Icono n="pencil" /> Editar evaluación</Link>}
          {id > 0 && d.perm.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminarUno({ id, codigo: d.codigo }, false).then((ok) => ok && nav('/evaluacion_medica'))}>Eliminar</Boton>}
        </div>
      </section>
      {f.ro && id > 0 && <div className="ev-banner"><Icono n="lock" /> {d.estado === 'anulado' ? 'Evaluación anulada: solo lectura.' : d.perm.crear ? 'Evaluación finalizada: se muestra en solo lectura. Usa «Editar evaluación» para corregirla.' : 'Solo lectura: no tienes permiso para editar evaluaciones.'}</div>}
      <div className="ev-layout">
        <Indice f={f} />
        <div className="ev-form">
          <Datos f={f} d={d} /><Motivo f={f} d={d} /><Personales f={f} /><Quirurgicos f={f} /><Gineco f={f} /><Familiares f={f} /><Medicamentos f={f} /><Habitos f={f} />
          <Epidemiologicos f={f} /><Laborales f={f} /><Vacunas f={f} /><Signos f={f} /><Antropo f={f} edad={p.edad} /><Examen f={f} /><Vision f={f} /><Audio f={f} d={d} /><Espiro f={f} d={d} /><Estudios f={f} d={d} />
          <Diagnostico f={f} /><Conclusion f={f} d={d} /><Cierre f={f} d={d} />
        </div>
      </div>
      {!f.ro && <Barra f={f} nuevo={!id} ocupado={ocupado} guardar={(e) => void guardar(e)} cancelar={() => void cancelar()} />}
    </div>
  );
}
