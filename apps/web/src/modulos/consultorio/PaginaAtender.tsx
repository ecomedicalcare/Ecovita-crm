import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BotonEnlace, Pagina, Vacio } from '@/kit';
import { errorDe } from '../historia/util';
import { abrirConsulta } from './api';

/**
 * /consultorio/atender (fcu-2): la única puerta para atender. ?cita= abre la consulta de la cita; ?hc= o ?paciente=, la
 * del paciente sin cita (retoma mi borrador; con ?otra=1 abre uno nuevo). Agenda, Historia, Pacientes y Médicos llegan aquí.
 */
export function PaginaAtender() {
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const [error, setError] = useState<string | null>(null);
  // Una sola petición aunque el efecto corra dos veces: con ?otra=1 abriría dos borradores
  const pedida = useRef(false);
  useEffect(() => {
    if (pedida.current) return;
    pedida.current = true;
    const n = (k: string) => Number(params.get(k)) || undefined;
    abrirConsulta({ cita_id: n('cita'), hc_id: n('hc'), paciente_id: n('paciente'), otra: params.get('otra') === '1' || undefined })
      .then((r) => navegar(`/consultorio/${r.id}`, { replace: true }))
      .catch((e) => setError(errorDe(e)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return (
    <Pagina>
      <Vacio error icono="stethoscope" titulo="No se pudo abrir la consulta" detalle={error} extra={<BotonEnlace variante="ghost" icono="arrow-left" href="/consultorio">Ir al consultorio</BotonEnlace>} />
    </Pagina>
  );
  return (
    <Pagina>
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Abriendo la consulta">
        <i className="block h-10 w-64 rounded-md bg-foreground/7 animable:animate-pulse" />
        <i className="block h-72 rounded-2xl bg-foreground/7 animable:animate-pulse" />
      </div>
    </Pagina>
  );
}
