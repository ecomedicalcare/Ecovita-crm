import { textoRegla, tienePermiso } from '@ecovita/shared';
import { BotonEnlace, money } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_HONORARIOS, honorarios } from '../../nomina/honorarios/api';
import { Caja } from '../piezas';
import { Pares } from '@/components/ecognia/Bloques';
import { kv } from './Perfil';

/**
 * Honorarios del médico en su ficha (hon-1, H1): el acuerdo en solo lectura, con un enlace a Nómina › Honorarios, donde
 * se cambia. Solo lo ve quien ve los honorarios (H11): las cifras no salen para nadie más, ni para el propio médico.
 */
const ESTADO = { propio: 'Acuerdo propio', clinica: 'Con la tabla de la clínica', no_cobra: 'No cobra honorarios' } as const;

export function HonorariosMedico({ id }: { id: number }) {
  const { usuario } = useAuth();
  const ver = tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_ver_honorarios');
  const { datos: d } = useConsulta(CLAVE_HONORARIOS, honorarios, { activa: ver });
  const m = d?.medicos.find((x) => x.medico_id === id);
  if (!ver || !d || !m) return null;
  const a = m.acuerdo;
  const exc = d.excepciones.filter((r) => r.medico_id === id && !r.hasta);
  const ars = d.medico_ars.filter((x) => x.medico_id === id && x.factura === 'medico').map((x) => x.ars).join(', ');
  return (
    <Caja ico="hand-coins" titulo="Honorarios">
      <Pares items={[
        kv('Cómo cobra', ESTADO[m.estado]),
        ...(a ? [kv('Cobra como', a.persona === 'sociedad' ? `Sociedad · RNC ${a.rnc ?? 'sin anotar'}` : 'Persona física')] : []),
        ...(a?.minimo_mes != null ? [kv('Mínimo al mes', money(a.minimo_mes))] : []),
        ...(a?.tramos.length ? [kv('Escalonado', a.tramos.map((t) => `desde el estudio ${t.desde}: +${t.puntos} puntos`).join(' · '))] : []),
        ...(ars ? [kv('ARS que factura él mismo', ars)] : []),
        ...(exc.length ? [kv('Excepciones', exc.map((r) => `${r.objeto}: ${textoRegla(r)}`).join(' · '))] : []),
      ]} />
      <BotonEnlace variante="ghost" tamano="sm" icono="arrow-right" href="/nomina?pestana=honorarios" className="self-start">Ver en Nómina › Honorarios</BotonEnlace>
    </Caja>
  );
}
