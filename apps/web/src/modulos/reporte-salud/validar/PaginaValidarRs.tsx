import { useEffect, useState } from 'react';
import {
  CargandoValidacion, DatoValidacion, DatosValidacion, ErrorValidacion, EstadoValidacion, EtiquetaValidacion, IdValidacion,
  NotaValidacion, PaginaValidacion, SeccionValidacion, TarjetaValidacion,
} from '@/components/ecognia/Validacion';
import { api } from '@/lib/api';
// Reporte de salud está fuera del CSS inicial (@source not): esta pieza también se abre desde la ficha de la empresa
import '@/estilos/modulos-propios.css';

/**
 * Validación pública del QR del Reporte de salud (M6), sin sesión: confirma que el reporte es auténtico, si está vigente
 * o anulado, la empresa, la fecha, el médico y el resultado agregado. Nunca muestra nombres de trabajadores ni datos
 * clínicos. Piezas comunes en components/ecognia/Validacion (ronda id-6).
 */
interface ValidarRs {
  estado: 'vigente' | 'anulado'; codigo: string; fecha: string; empresa: string; total: number; indice: { valor: number; nivel: string } | null;
  medico: { nombre: string; exequatur: string } | null; centro: { nombre: string; logo: string; rnc: string; telefono: string; direccion: string };
}

/** token: viene de /validar/RS-<token> (qr-1). */
export default function PaginaValidarRs({ token }: { token: string }) {
  const [r, setR] = useState<ValidarRs | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api<ValidarRs>(`/api/publico/reporte-salud?token=${encodeURIComponent(token)}`, { cache: 'no-store' }).then(setR).catch((e: Error) => setErr(e.message || 'No se pudo validar el reporte.'));
  }, [token]);
  const ok = r?.estado === 'vigente', ce = r?.centro ?? null;
  return (
    <PaginaValidacion titulo={`Validación de reporte de salud · ${ce?.nombre ?? 'Ecognia'}`} centro={ce} sub="Verificación de reportes de salud ocupacional">
      {err ? <ErrorValidacion titulo="No se pudo verificar el reporte" mensaje={err} ayuda={null} />
        : !r ? <CargandoValidacion /> : <TarjetaValidacion>
          <EstadoValidacion tono={ok ? 'ok' : 'peligro'} icono={ok ? 'shield-check' : 'ban'} titulo={ok ? 'Reporte de salud válido' : 'Reporte anulado'}>
            {ok ? 'Es auténtico y fue emitido por el centro médico.' : 'Fue anulado por el centro médico y no tiene valor.'}
          </EstadoValidacion>
          <IdValidacion numero={r.codigo}><EtiquetaValidacion icono="chart-column">Reporte de salud</EtiquetaValidacion></IdValidacion>
          <SeccionValidacion icono="building-2" titulo="Reporte">
            <DatosValidacion>
              <DatoValidacion et="Empresa">{r.empresa}</DatoValidacion>
              <DatoValidacion et="Emitido">{r.fecha}</DatoValidacion>
              <DatoValidacion et="Personas evaluadas">{r.total}</DatoValidacion>
              {r.indice && <DatoValidacion et="Índice de salud">{r.indice.valor} · {r.indice.nivel}</DatoValidacion>}
            </DatosValidacion>
          </SeccionValidacion>
          {r.medico && <SeccionValidacion icono="pen-line" titulo="Firma">
            <DatosValidacion>
              <DatoValidacion et="Médico responsable">{r.medico.nombre}</DatoValidacion>
              <DatoValidacion et="Exequátur" mono>{r.medico.exequatur || '—'}</DatoValidacion>
            </DatosValidacion>
          </SeccionValidacion>}
          <NotaValidacion>Por confidencialidad, esta página solo confirma el reporte: no muestra datos de ningún trabajador.</NotaValidacion>
        </TarjetaValidacion>}
    </PaginaValidacion>
  );
}
