import { Suspense, lazy, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DocConsulta, MedConsulta } from '@ecovita/shared';
import { Boton, BotonIcono, Cargando, FalloLinea, Icono, Tarjeta, corta, toast } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import { verCert } from '../../certificados/pdf/archivo';
import { abrirPdf, prellenar } from '../../docmed/api';
import { desdeVademecum } from '../../docmed/enlaces';
import type { PedidoEmitir } from '../../docmed/emitir/ModalEmitir';
import { errorDe } from '../../historia/util';
import { claveDocumentos, documentos, evaluacionDeConsulta } from '../api';
import type { Abierta, NuevoDoc } from './Ventanas';

const Ventanas = lazy(() => import('./Ventanas'));

/**
 * Documentos de la consulta (con-4): se emiten sin salir de ella, con el paciente, el médico, el diagnóstico y los
 * medicamentos ya puestos, y quedan en la lista para imprimirlos o corregirlos.
 */
const NUEVOS: [NuevoDoc, string, string, 'indicaciones' | 'certificados'][] = [
  ['receta', 'Receta', 'pill', 'indicaciones'], ['orden', 'Análisis y estudios', 'flask-conical', 'indicaciones'], ['referimiento', 'Referimiento', 'stethoscope', 'indicaciones'],
  ['certificado', 'Certificado médico', 'file-badge', 'certificados'], ['licencia', 'Licencia médica', 'bed', 'certificados'], ['asistencia', 'Constancia de asistencia', 'calendar-check', 'certificados'],
];
const VIA: Record<string, string> = { subcutanea: 'subcutánea', topica: 'tópica' };

/** Los medicamentos de la consulta como los pide la receta. Los del Vademécum dicen además si son controlados. */
async function paraReceta(meds: MedConsulta[]): Promise<PedidoEmitir['meds']> {
  const ids = [...new Set(meds.map((m) => Number(m.medicamento_id)).filter(Boolean))];
  const vad = ids.length ? (await prellenar(`vad=${ids.join(',')}`)).meds : [];
  return meds.map((m) => {
    const v = vad.find((x) => x.id === Number(m.medicamento_id));
    return { ...(v ? desdeVademecum(v) : { nombre_medicamento: m.medicamento, principio_activo: m.principio_activo ?? '' }), dosis: m.dosis ?? '', via_administracion: VIA[m.via ?? ''] ?? (m.via || 'oral'),
      frecuencia: m.frecuencia ?? '', duracion: m.duracion ?? '', instrucciones_esp: m.indicaciones ?? '' };
  });
}

interface Props { id: number; dx: string; cie: string; meds: MedConsulta[]; /** Guarda lo que se está escribiendo; false = no se pudo. */ alDia?: () => Promise<boolean> }
export function Documentos({ id, dx, cie, meds, alDia }: Props) {
  const { datos, error, recargar } = useConsulta(claveDocumentos(id), () => documentos(claveDocumentos(id)));
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [abriendo, setAbriendo] = useState('');
  const navigate = useNavigate();
  if (datos && !datos.items.length && !datos.puede.indicaciones && !datos.puede.certificados && !datos.puede.evaluaciones) return null;

  /** fcu-3b: la evaluación ocupacional se llena en su formulario, ya con la historia y los signos de esta consulta. */
  const evaluacion = async () => {
    setAbriendo('evaluacion');
    try {
      if (alDia && !(await alDia())) return toast('warn', 'Primero guarda la consulta: hay cambios que no se pudieron guardar.');
      const r = await evaluacionDeConsulta(id);
      navigate(`/evaluacion_medica/${r.id}/editar`);
    } catch (e) { toast('error', errorDe(e)); } finally { setAbriendo(''); }
  };
  const abrirEval = (x: DocConsulta) => navigate(`/evaluacion_medica/${x.id}${x.editar ? '/editar' : ''}`);

  const nuevo = async (que: NuevoDoc) => {
    setAbriendo(que);
    try {
      if (alDia && !(await alDia())) return toast('warn', 'Primero guarda la consulta: hay cambios que no se pudieron guardar.');
      const [d, m] = await Promise.all([documentos(claveDocumentos(id)), que === 'receta' ? paraReceta(meds) : []]);
      if (!d.medico) return toast('warn', 'Elige el médico de la consulta: es quien firma los documentos.');
      setAbierta({ nuevo: que, datos: d, dx: dx.trim(), dxCie: [cie, dx].map((x) => x.trim()).filter(Boolean).join(' · '), meds: m });
    } catch (e) { toast('error', errorDe(e)); } finally { setAbriendo(''); }
  };
  const imprimir = (x: DocConsulta) => (x.clase === 'indicacion' ? void abrirPdf([x.id]) : void verCert([x.id]).catch((e) => toast('error', errorDe(e))));

  return (
    <Tarjeta>
      <SeccionPanel titulo="Documentos de esta consulta" icono="files" className="gap-4">
        {error && !datos ? <FalloLinea mensaje="No se pudieron cargar los documentos" onReintentar={recargar} /> : !datos ? <Cargando n={2} /> : <>
          <div className="flex flex-wrap gap-2 max-sm:*:flex-auto pointer-coarse:*:min-h-12">
            {NUEVOS.filter(([, , , p]) => datos.puede[p]).map(([k, t, ico]) => <Boton key={k} icono={ico} ocupado={abriendo === k} disabled={!!abriendo} onClick={() => void nuevo(k)}>{t}</Boton>)}
            {datos.puede.evaluaciones && !datos.items.some((x) => x.clase === 'evaluacion') && <Boton icono="clipboard-check" ocupado={abriendo === 'evaluacion'} disabled={!!abriendo} onClick={() => void evaluacion()}>Evaluación ocupacional</Boton>}
          </div>
          {datos.items.length > 0 && (
            <ul className="m-0 grid list-none divide-y divide-border p-0" aria-label="Documentos emitidos">
              {datos.items.map((x) => {
                const anulado = x.estado.startsWith('anulad'), borrador = x.estado === 'borrador';
                return (
                  <li key={`${x.clase}-${x.id}`} className="flex min-w-0 flex-wrap items-center gap-2 py-2 last:pb-0">
                    <Icono n={x.icono} className="size-4 flex-none text-muted-foreground" />
                    <span className="grid min-w-0 flex-1 basis-40 text-sm"><b className="font-semibold break-words">{x.titulo}</b><small className="text-xs text-muted-foreground tabular-nums">{[x.numero || 'Sin número', corta(x.fecha)].join(' · ')}</small></span>
                    <Insignia tono={anulado ? 'peligro' : borrador ? 'aviso' : 'ok'}>{anulado ? 'Anulado' : borrador ? 'Borrador' : 'Emitido'}</Insignia>
                    <span className="ml-auto flex gap-2">
                      {x.clase === 'evaluacion' && <BotonIcono icono={x.editar ? 'pencil' : 'eye'} etiqueta={`${x.editar ? 'Seguir llenando' : 'Ver'} ${x.titulo} ${x.numero}`} onClick={() => abrirEval(x)} />}
                      {x.imprimir && <BotonIcono icono="printer" etiqueta={`Imprimir ${x.titulo} ${x.numero}`} onClick={() => imprimir(x)} />}
                      {x.editar && x.clase !== 'evaluacion' && <BotonIcono icono="pencil" etiqueta={`Editar ${x.titulo} ${x.numero}`} onClick={() => setAbierta({ editar: x, datos })} />}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </>}
      </SeccionPanel>
      {abierta && <Suspense fallback={null}><Ventanas consulta={id} v={abierta} cerrar={() => setAbierta(null)} alEmitir={() => void recargar()} /></Suspense>}
    </Tarjeta>
  );
}
