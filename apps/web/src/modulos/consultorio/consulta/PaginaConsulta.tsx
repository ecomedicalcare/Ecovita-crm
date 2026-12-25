import { useCallback, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alternar, Boton, CabeceraPagina, Icono, Pagina, Tarjeta, toast } from '@/kit';
import { Aviso, SeccionPanel } from '@/components/ecognia/Bloques';
import { Pasos } from '@/components/ecognia/Pasos';
import type { FormConsulta, Poner } from '../../historia/consulta/estado';
import { BarraAcciones } from '../../pacs/comun/BarraAcciones';
import { PACIENTE, consultaMuestra } from '../muestra';
import { Ficha, Historial } from './Lados';
import { Diagnostico, Documentos, Examen, Motivo, Plan, SignosVitales, UnidadPeso } from './Secciones';

/**
 * Consulta en una página (con-1, maqueta con datos ficticios; docs/plan-consultorio.md §4.4 B). D2: Carlos elige entre
 * (a) los 3 pasos de hoy y (b) una sola página con scroll. El selector «Versión» es solo de la maqueta.
 */
interface Seccion { titulo: string; extra?: ReactNode; icono: string; paso: number; ver: ReactNode }
const PASOS = ['Motivo y signos', 'Examen y diagnóstico', 'Plan y documentos'];

export function PaginaConsulta() {
  const navegar = useNavigate();
  const [params, setParams] = useSearchParams();
  const version = params.get('version') === 'pagina' ? 'pagina' : 'pasos';
  const [paso, setPaso] = useState(() => Math.min(2, Math.max(0, Number(params.get('paso')) || 0)));
  const [f, setF] = useState<FormConsulta>(consultaMuestra);
  const poner: Poner = useCallback((k, v) => setF((a) => ({ ...a, [k]: typeof v === 'function' ? (v as (x: unknown) => unknown)(a[k]) : v })), []);
  const p = { f, poner };
  const secciones: Seccion[] = [
    { titulo: 'Motivo y enfermedad actual', icono: 'message-square-heart', paso: 0, ver: <Motivo {...p} /> },
    { titulo: 'Signos vitales', icono: 'heart-pulse', paso: 0, extra: <UnidadPeso {...p} />, ver: <SignosVitales {...p} /> },
    { titulo: 'Examen físico', icono: 'scan-heart', paso: 1, ver: <Examen {...p} /> },
    { titulo: 'Diagnóstico', icono: 'target', paso: 1, ver: <Diagnostico {...p} /> },
    { titulo: 'Plan y medicamentos', icono: 'clipboard-pen-line', paso: 2, ver: <Plan {...p} /> },
    { titulo: 'Documentos de esta consulta', icono: 'files', paso: 2, ver: <Documentos /> },
  ];
  const enPasos = version === 'pasos';
  const volver = () => navegar('/consultorio');
  const finalizar = () => {
    const falta = !f.motivo.trim() ? 0 : !f.dx.trim() ? 1 : null;
    if (falta === null) { toast('ok', 'Así terminará la consulta. En la maqueta no se guarda nada.'); return volver(); }
    setPaso(falta);
    toast('warn', falta ? 'Escribe el diagnóstico principal para finalizar.' : 'Escribe el motivo de consulta para finalizar.');
  };
  return (
    <Pagina>
      <CabeceraPagina icono="user-round" titulo={PACIENTE.nombre} sub={`${PACIENTE.datos} · ${PACIENTE.cita}`}
        acciones={<><Alternar etiqueta="Versión de la maqueta" valor={version} onCambiar={(v) => setParams({ version: v }, { replace: true })}
          opciones={[{ valor: 'pasos', etiqueta: 'A · 3 pasos' }, { valor: 'pagina', etiqueta: 'B · Una página' }]} />
          <Boton icono="arrow-left" onClick={volver}>Consultorio</Boton></>} />
      <Aviso titulo="Maqueta para aprobar">Compara las versiones A y B con el selector de arriba. Los datos son ficticios y nada se guarda.</Aviso>
      <div className="grid items-start gap-6 md:grid-cols-3 xl:grid-cols-4">
        <div className="min-w-0 md:max-xl:col-span-3 xl:sticky xl:top-20"><Ficha /></div>
        <div className="grid min-w-0 gap-6 md:col-span-2">
          {enPasos && <Pasos pasos={PASOS} actual={paso} abrir={setPaso} libre etiqueta="Pasos de la consulta" />}
          {secciones.filter((s) => !enPasos || s.paso === paso).map((s) => (
            <Tarjeta key={s.titulo}><SeccionPanel titulo={s.titulo} icono={s.icono} extra={s.extra} className="gap-4">{s.ver}</SeccionPanel></Tarjeta>
          ))}
          {enPasos && (
            <div className="flex flex-wrap justify-between gap-2 pointer-coarse:*:min-h-12">
              {paso > 0 ? <Boton icono="arrow-left" onClick={() => setPaso(paso - 1)}>Anterior</Boton> : <span />}
              {paso < 2 && <Boton onClick={() => setPaso(paso + 1)}>Siguiente <Icono n="arrow-right" /></Boton>}
            </div>
          )}
        </div>
        <div className="min-w-0 md:sticky md:top-20"><Historial /></div>
      </div>
      <BarraAcciones etiqueta="Acciones de la consulta" estado={{ tono: 'ok', txt: `${PACIENTE.nombre} · Borrador guardado 9:42 a. m.` }}
        celular={[{ ico: 'save', txt: 'Guardar borrador', fn: () => undefined }]}>
        <Boton icono="save">Guardar</Boton>
        <Boton variante="primary" icono="circle-check" onClick={finalizar}>Finalizar consulta</Boton>
      </BarraAcciones>
    </Pagina>
  );
}
