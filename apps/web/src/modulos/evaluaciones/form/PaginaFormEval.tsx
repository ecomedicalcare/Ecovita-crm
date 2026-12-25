import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Boton, BotonEnlace, Cargando, Pagina, Vacio, confirmar, toast } from '@/kit';
import { useSalirSinGuardar } from '@/components/ecognia/Formulario';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { eliminarUno } from '../acciones';
import { claveForm, guardar as guardarApi, leerForm, reabrir as reabrirApi } from './api';
import { AvisosEstado, Cabecera, Migas } from './Cabecera';
import { ModalFirmar } from './ModalFirmar';
import { Barra, Indice } from './Indice';
import { irSeccion } from './navegar';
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
    // Lo imposible o a medias se dice con su campo y lleva a su sección (la API también lo rechaza)
    if (f.malos.length && (estado === 'borrador' || firmando)) { f.revisar(); toast('error', f.malos.length > 1 ? `${f.malos[0]!.mensaje} Y ${f.malos.length - 1} más por revisar.` : f.malos[0]!.mensaje); irSeccion(f.malos[0]!.seccion); return; }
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

  if (error && !d) return <Pagina><Vacio error icono="circle-x" titulo="No se pudo abrir la evaluación" detalle={String(error)}
    extra={<div className="flex flex-wrap justify-center gap-2"><Boton variante="ghost" icono="rotate-ccw" onClick={() => void recargar()}>Reintentar</Boton>
      <BotonEnlace variante="ghost" href="/evaluacion_medica">Volver a evaluaciones</BotonEnlace></div>} /></Pagina>;
  if (!d) return <Pagina><Cargando /></Pagina>;
  const p = d.paciente, nombre = `${p.nombre} ${p.apellido}`.trim();
  const reabrirla = async () => {
    const r = await confirmar({ title: '¿Reabrir la evaluación firmada?', icon: 'warning', input: 'textarea', inputPlaceholder: 'Motivo de la corrección (queda en el historial)',
      html: 'Vuelve a borrador para corregirla; la firma se anula y habrá que firmarla otra vez.', confirmButtonText: 'Reabrir',
      inputValidator: (v: string) => (v.trim().length < 5 ? 'Escribe el motivo (al menos 5 caracteres).' : null) });
    if (!r.isConfirmed) return;
    try { toast('ok', (await reabrirApi(id, String(r.value))).msg); nav(`/evaluacion_medica/${id}/editar`, { replace: true }); void recargar(); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const eliminar = () => void eliminarUno({ id, codigo: d.codigo }).then((ok) => ok && nav('/evaluacion_medica'));
  return (
    <Pagina>
      <Migas d={d} nombre={nombre} />
      <Cabecera d={d} f={f} nombre={nombre} recien={recien} reabrir={() => void reabrirla()} eliminar={eliminar} />
      <AvisosEstado d={d} ro={f.ro} />
      <div className="flex min-w-0 flex-col gap-6 xl:flex-row xl:items-start">
        <Indice f={f} paciente={`${nombre}${p.edad != null ? ` · ${p.edad} años` : ''}`} />
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <Datos f={f} d={d} /><Motivo f={f} d={d} /><Personales f={f} /><Quirurgicos f={f} /><Gineco f={f} /><Familiares f={f} /><Medicamentos f={f} /><Habitos f={f} />
          <Epidemiologicos f={f} /><Laborales f={f} /><Vacunas f={f} /><Signos f={f} /><Antropo f={f} /><Examen f={f} /><Vision f={f} /><Audio f={f} d={d} /><Espiro f={f} d={d} /><Estudios f={f} d={d} />
          <Diagnostico f={f} /><Conclusion f={f} d={d} /><Cierre f={f} d={d} />
        </div>
      </div>
      {!f.ro && <Barra f={f} nuevo={!id} ocupado={ocupado} guardar={(e) => void guardar(e)} cancelar={() => nav('/evaluacion_medica')} />}
      <ModalFirmar abierto={firmar} f={f} d={d} ocupado={ocupado} cerrar={() => setFirmar(false)} firmar={() => void guardar('finalizado', true)} />
      <EnviosEval />
    </Pagina>
  );
}
