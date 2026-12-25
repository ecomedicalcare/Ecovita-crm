import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Boton, Icono, abrirMenu, confirmar, fecha, iniciales, toast } from '@/kit';
import { useSalirSinGuardar } from '@/components/ecognia/Formulario';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { crm } from '../api';
import { eliminarUno } from '../acciones';
import { claveForm, guardar as guardarApi, leerForm, reabrir as reabrirApi } from './api';
import { ModalFirmar } from './ModalFirmar';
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
import './form-6.css';
import { docPantalla, verPdf } from '../pdf/archivo';
import { menuPdf } from '../pdf/acciones';
import { pedirEnvio } from '../envios/estado';
import { EnviosEval } from '../envios/Envios';

/**
 * Formulario de la evaluación: /evaluacion_medica/nueva?paciente_id=N, /evaluacion_medica/:id (ver)
 * y /evaluacion_medica/:id/editar. Solo lectura de verdad si está finalizada o anulada; Ctrl+S guarda el borrador; al
 * salir con cambios el navegador pregunta; al finalizar avisa qué secciones quedaron incompletas.
 */
export default function PaginaFormEval() {
  const { id: idTxt } = useParams(), [sp] = useSearchParams(), nav = useNavigate();
  const id = Number(idTxt) || 0, editar = location.pathname.endsWith('/editar'), pid = Number(sp.get('paciente_id')) || 0;
  const recien = !id && sp.get('nuevo') === '1'; // viene del «Registro rápido»: la cabecera se ilumina con sus datos
  const k = claveForm(id, pid, editar);
  const { datos: d, error, recargar } = useConsulta(k, () => leerForm(k));
  const f = useFormEval(d);
  useSalirSinGuardar(f.sucio); // menú, enlaces, «Atrás», recargar o cerrar con cambios: pregunta antes
  const [ocupado, setOcupado] = useState(false);

  const [firmar, setFirmar] = useState(false);
  const guardar = async (estado: 'borrador' | 'finalizado', firmando = false, encima = false): Promise<void> => {
    if (!d || f.ro || ocupado) return;
    // «Completar y firmar» abre su modal (resumen + confirmación); desde ahí se llama con firmado = true
    if (estado === 'finalizado' && !firmando) { setFirmar(true); return; }
    setOcupado(true);
    try {
      const desde = f.marca(), pedido = f.pedido(estado);
      const r = await guardarApi(encima ? { ...pedido, version: undefined } : pedido);
      let limpio = true;
      flushSync(() => { limpio = f.guardado(r.id, desde, r.version); setFirmar(false); }); // antes de navegar: ya no hay nada que preguntar
      toast('ok', r.msg);
      if (!id || estado === 'finalizado') nav(`/evaluacion_medica/${r.id}${estado === 'borrador' ? '/editar' : ''}`, { replace: true }); else if (limpio) void recargar();
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'cambio_ajeno') {
        setOcupado(false);
        const c = await confirmar({ title: 'Otra persona guardó esta evaluación', icon: 'warning', text: 'Cambió mientras la editabas. Si guardas encima, lo tuyo reemplaza lo suyo (queda en el historial de cada sección).',
          confirmButtonText: 'Guardar encima', cancelButtonText: 'Seguir editando' });
        if (c.isConfirmed) await guardar(estado, firmando, true);
        return;
      }
      toast('error', (e as Error).message || 'No se pudo guardar.');
    }
    finally { setOcupado(false); }
  };
  // «Adjuntar estudios» y «Ver estudios» llegan con #sec-estudios: la sección existe cuando ya cargaron los datos (BTN-005)
  const lista = !!d;
  useEffect(() => { if (lista && location.hash.startsWith('#sec-')) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' }); }, [lista, id]);
  useEffect(() => { // Ctrl+S = guardar borrador
    const t = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void guardar('borrador'); } };
    document.addEventListener('keydown', t); return () => document.removeEventListener('keydown', t);
  });

  if (error) return <div className="ck-page"><div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo abrir la evaluación</div>
    <div className="ck-empty__s">{String(error)}</div><Link className="ck-btn ck-btn--ghost" to="/evaluacion_medica">Volver a evaluaciones</Link></div></div>;
  if (!d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const p = d.paciente, nombre = `${p.nombre} ${p.apellido}`.trim(), fin = d.estado === 'finalizado';
  const est = d.estado === 'finalizado' ? ['ok', 'circle-check', 'Finalizada'] : d.estado === 'borrador' ? ['warn', 'hourglass', 'Borrador'] : d.estado === 'anulado' ? ['danger', 'ban', 'Anulada'] : d.estado === 'solicitada' ? ['info', 'calendar-plus', 'Solicitada'] : ['info', 'file-plus-2', 'Nueva'];
  const reabrirla = async () => {
    const r = await confirmar({ title: '¿Reabrir la evaluación firmada?', icon: 'warning', input: 'textarea', inputPlaceholder: 'Motivo de la corrección (queda en el historial)',
      html: 'Vuelve a borrador para corregirla; la firma se anula y habrá que firmarla otra vez.', confirmButtonText: 'Reabrir',
      inputValidator: (v: string) => (v.trim().length < 5 ? 'Escribe el motivo (al menos 5 caracteres).' : null) });
    if (!r.isConfirmed) return;
    try { toast('ok', (await reabrirApi(id, String(r.value))).msg); nav(`/evaluacion_medica/${id}/editar`, { replace: true }); void recargar(); }
    catch (e) { toast('error', (e as Error).message); }
  };
  /** Vista previa (POST vista_previa del CRM): lo que hay en pantalla, sin guardar, con la marca «VISTA PREVIA». */
  const previa = (tipo: 'expediente' | 'aptitud') => verPdf(() => docPantalla(d, f), tipo).catch((e: Error) => toast('error', e.message));
  const menuPrevia = (b: HTMLElement) => abrirMenu(b, [{ ico: 'file-text', txt: 'Expediente completo', fn: () => void previa('expediente') },
    { ico: 'badge-check', txt: 'Certificado de aptitud', fn: () => void previa('aptitud') }]);
  return (
    <div className={`ck-page ev-page${f.ro ? ' is-ro' : ''}`}>
      <nav className="ev-crumb" aria-label="Ubicación"><Link to="/evaluacion_medica"><Icono n="arrow-left" /> Evaluaciones</Link><span>/</span>
        <Link to={`/pacientes/${p.id}`}>{nombre}</Link><span>/</span><span>{d.codigo || 'Nueva evaluación'}</span></nav>
      <section className={`ev-hero ev-hero--${p.sexo === 'F' ? 'f' : p.sexo === 'M' ? 'm' : 'o'}${recien ? ' is-recien' : ''}`}>
        <div className="ev-hero__main">
          <div className="ev-hero__avatar">{iniciales(nombre)}</div>
          <div className="ev-hero__t"><div className="ev-hero__kicker"><Icono n="stethoscope" /> Evaluación médica general {d.codigo && <span className="ck-code">{d.codigo}</span>}
              {recien && <span className="ck-tag ck-tag--ok ev-recien"><Icono n="user-check" /> Recién registrado · datos cargados</span>}</div>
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
          {id > 0 && f.ro && <Boton variante="soft" tamano="sm" icono="file-text" onClick={(ev) => menuPdf(ev.currentTarget, id)}>PDF</Boton>}
          {!f.ro && <Boton variante="ghost" tamano="sm" icono="eye" title="El PDF con lo que hay en pantalla, sin guardar" onClick={(ev) => menuPrevia(ev.currentTarget)}>Vista previa PDF</Boton>}
          {fin && <Boton variante="soft" tamano="sm" icono="send" onClick={() => pedirEnvio({ tipo: 'paciente', id })}>Enviar</Boton>}
          {fin && <a className="ck-btn ck-btn--ghost ck-btn--sm" href={crm.notas(id)}><Icono n="notebook-pen" /> Nota de evolución</a>}
          {id > 0 && f.ro && d.perm.crear && (d.estado === 'borrador' || d.estado === 'solicitada') && <Link className="ck-btn ck-btn--primary ck-btn--sm" to={`/evaluacion_medica/${id}/editar`}><Icono n="pencil" /> Editar evaluación</Link>}
          {id > 0 && fin && d.perm.crear && <Boton variante="ghost" tamano="sm" icono="lock-open" onClick={() => void reabrirla()}>Reabrir para corregir</Boton>}
          {id > 0 && d.perm.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminarUno({ id, codigo: d.codigo }).then((ok) => ok && nav('/evaluacion_medica'))}>Eliminar</Boton>}
        </div>
      </section>
      {f.ro && id > 0 && <div className="ev-banner"><Icono n="lock" /> {d.estado === 'anulado' ? 'Evaluación anulada: solo lectura.' : fin ? `Evaluación firmada${d.firmado ? ` el ${d.firmado.en} por ${d.firmado.por}` : ''}: no se edita. Para corregirla, «Reabrir para corregir» (con su motivo).` : d.perm.crear ? 'Solo lectura. Usa «Editar evaluación» para corregirla.' : 'Solo lectura: no tienes permiso para editar evaluaciones.'}</div>}
      {d.estado === 'solicitada' && <div className="ev-banner is-info"><Icono n="calendar-plus" /> Solicitada desde la Agenda{d.cita ? ` (cita #${d.cita.id} del ${d.cita.fecha}${d.cita.estudio ? ` · ${d.cita.estudio}` : ''})` : ''}: llénala y, al terminar, «Completar y firmar».</div>}
      <div className="ev-layout">
        <Indice f={f} />
        <div className="ev-form">
          <Datos f={f} d={d} /><Motivo f={f} d={d} /><Personales f={f} /><Quirurgicos f={f} /><Gineco f={f} /><Familiares f={f} /><Medicamentos f={f} /><Habitos f={f} />
          <Epidemiologicos f={f} /><Laborales f={f} /><Vacunas f={f} /><Signos f={f} /><Antropo f={f} edad={p.edad} /><Examen f={f} /><Vision f={f} /><Audio f={f} d={d} /><Espiro f={f} d={d} /><Estudios f={f} d={d} />
          <Diagnostico f={f} /><Conclusion f={f} d={d} /><Cierre f={f} d={d} />
        </div>
      </div>
      {!f.ro && <Barra f={f} nuevo={!id} ocupado={ocupado} guardar={(e) => void guardar(e)} cancelar={() => nav('/evaluacion_medica')} />}
      <ModalFirmar abierto={firmar} f={f} d={d} ocupado={ocupado} cerrar={() => setFirmar(false)} firmar={() => void guardar('finalizado', true)} />
      <EnviosEval />
    </div>
  );
}
