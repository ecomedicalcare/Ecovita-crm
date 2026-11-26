import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PestanasGoo, Vacio, type PestanaGoo } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_OPCIONES, claveMedico, medico, opciones } from '../api';
import { FormMedico, type PedidoForm } from '../FormMedico';
import { Agenda } from './Agenda';
import { Consultas } from './Consultas';
import { Firma } from './Firma';
import { Hero } from './Hero';
import { Horario } from './Horario';
import { Hoy } from './Hoy';
import { Pacientes } from './Pacientes';
import { Perfil } from './Perfil';
import '@/kit/estilos/modulos/medicos.css';

/**
 * /medicos/:id (medicos.php?id=N&tab=…): ficha de cualquier médico o «Mi consultorio» si es el mío. Cada pestaña carga sus
 * datos solo cuando se abre (en el CRM, «Hoy» se volvía a pedir siempre; aquí se refresca sola cada minuto).
 */
const TABS: [string, string, string][] = [
  ['hoy', 'sun', 'Hoy'], ['pacientes', 'users-round', 'Pacientes'], ['consultas', 'stethoscope', 'Consultas'], ['agenda', 'calendar-days', 'Agenda'],
  ['horario', 'clock', 'Horario'], ['firma', 'signature', 'Firma y sello'], ['perfil', 'id-card', 'Perfil'],
];

export function PaginaMedico() {
  const id = Number(useParams().id) || 0;
  const [sp] = useSearchParams();
  const ir = useNavigate();
  const { datos: op } = useConsulta(CLAVE_OPCIONES, opciones);
  const { datos: m, error, recargar } = useConsulta(claveMedico(id), () => medico(id), { mantener: false });
  const [tab, setTab] = useState(sp.get('tab') ?? 'hoy');
  const [form, setForm] = useState<PedidoForm | null>(null);
  const [cuentas, setCuentas] = useState<Record<string, number>>({});
  const contar = useCallback((k: string) => (n: number) => setCuentas((c) => (c[k] === n ? c : { ...c, [k]: n })), []);
  const cPac = useCallback((n: number) => contar('pacientes')(n), [contar]);
  const cCons = useCallback((n: number) => contar('consultas')(n), [contar]);

  if (error && !m) return <Vacio error icono="stethoscope" titulo={error} extra={<Link className="ck-btn ck-btn--ghost" to="/medicos?vista=directorio">Volver a Médicos</Link>} />;
  if (!m || !op || m.id !== id) return <div className="ck-page md-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const s = m.stats;
  const pestanas: PestanaGoo[] = TABS.map(([k, ico, t]) => ({
    valor: k, etiqueta: k === 'hoy' && m.esMio ? 'Mi día' : t, icono: ico, color: 'var(--ck-acc)',
    contador: k === 'hoy' ? s.citasHoy || undefined : k === 'pacientes' ? cuentas.pacientes ?? s.pacientes : k === 'consultas' ? cuentas.consultas ?? s.consultas : undefined,
    aviso: k === 'firma' && (!m.firma || !m.sello) ? 'warn' : k === 'hoy' && s.borradores + s.evaluacionesPend + s.notasPend > 0 ? 'warn' : undefined,
  }));
  const activa = TABS.some(([k]) => k === tab) ? tab : 'hoy';
  const panel = (k: string, el: React.ReactNode) => <section className="md-pane" role="tabpanel" aria-label={TABS.find((t) => t[0] === k)?.[2]}>{el}</section>;
  const editar = () => setForm({ id: m.id });
  return (
    <div className="ck-page md-page">
      <Hero m={m} op={op} editar={editar} cambio={() => void recargar()} salir={() => ir('/medicos?vista=directorio')} />
      <PestanasGoo pestanas={pestanas} activa={activa} onCambiar={setTab} url="tab" pegajosa etiqueta="Secciones del médico"
        paneles={{
          hoy: panel('hoy', <Hoy m={m} op={op} activa={activa === 'hoy'} />),
          pacientes: panel('pacientes', <Pacientes m={m} op={op} activa={activa === 'pacientes'} contar={cPac} />),
          consultas: panel('consultas', <Consultas m={m} activa={activa === 'consultas'} contar={cCons} />),
          agenda: panel('agenda', <Agenda m={m} op={op} activa={activa === 'agenda'} />),
          horario: panel('horario', <Horario m={m} />),
          firma: panel('firma', <Firma m={m} />),
          perfil: panel('perfil', <Perfil m={m} op={op} editar={editar} />),
        }} />
      <FormMedico pedido={form} op={op} onCerrar={() => setForm(null)} />
    </div>
  );
}
