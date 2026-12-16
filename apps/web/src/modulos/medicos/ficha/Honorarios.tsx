import { Link } from 'react-router-dom';
import { textoRegla, tienePermiso } from '@ecovita/shared';
import { Icono, money } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_HONORARIOS, honorarios } from '../../nomina/honorarios/api';
import { Caja } from '../piezas';
import { Kv } from './Perfil';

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
  const ars = a?.ars_directas.map((x) => d.ars.find((y) => y.id === x)?.nombre).filter(Boolean).join(', ');
  return (
    <Caja ico="hand-coins" titulo="Honorarios">
      <div className="ck-kvgrid">
        <Kv l="Cómo cobra" v={ESTADO[m.estado]} />
        {a && <Kv l="Cobra como" v={a.persona === 'sociedad' ? `Sociedad · RNC ${a.rnc ?? '—'}` : 'Persona física'} />}
        {a?.minimo_mes != null && <Kv l="Mínimo al mes" v={money(a.minimo_mes)} />}
        {!!a?.tramos.length && <Kv l="Escalonado" v={a.tramos.map((t) => `desde el estudio ${t.desde}: +${t.puntos} puntos`).join(' · ')} />}
        {ars && <Kv l="ARS que factura él mismo" v={ars} ancho />}
        {exc.length > 0 && <Kv l="Excepciones" v={exc.map((r) => `${r.objeto}: ${textoRegla(r)}`).join(' · ')} ancho />}
      </div>
      <Link className="ck-btn ck-btn--ghost ck-btn--sm self-start" to="/nomina?pestana=honorarios"><Icono n="arrow-right" /> Ver en Nómina › Honorarios</Link>
    </Caja>
  );
}
