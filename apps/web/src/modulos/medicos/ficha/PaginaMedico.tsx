import { Suspense, lazy, useCallback, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BotonEnlace, Cargando, Pagina, PestanasGoo, Vacio, type PestanaGoo, useYaAbierto } from '@/kit';
import '@/estilos/modulos-propios.css';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_OPCIONES, claveMedico, medico, opciones } from '../api';
import type { PedidoForm } from '../FormMedico';
import { Hero } from './Hero';
import { Hoy } from './Hoy';

// M4 (Parte B, 25-dic-2026): solo «Mi día» viene con la página; cada otra pestaña y el formulario bajan al abrirse
const Pacientes = lazy(() => import('./Pacientes').then((x) => ({ default: x.Pacientes })));
const Consultas = lazy(() => import('./Consultas').then((x) => ({ default: x.Consultas })));
const Agenda = lazy(() => import('./Agenda').then((x) => ({ default: x.Agenda })));
const Horario = lazy(() => import('./Horario').then((x) => ({ default: x.Horario })));
const Firma = lazy(() => import('./Firma').then((x) => ({ default: x.Firma })));
const Perfil = lazy(() => import('./Perfil').then((x) => ({ default: x.Perfil })));
const FormMedico = lazy(() => import('../FormMedico').then((x) => ({ default: x.FormMedico })));

/**
 * /medicos/:id: ficha de cualquier médico o «Mi consultorio» si es el mío. Cada pestaña carga sus
 * datos solo cuando se abre (en el CRM, «Hoy» se volvía a pedir siempre; aquí se refresca sola cada minuto).
 */
const TABS: [string, string, string][] = [
  ['hoy', 'sun', 'Hoy'], ['pacientes', 'users-round', 'Pacientes'], ['consultas', 'stethoscope', 'Consultas'], ['agenda', 'calendar-days', 'Agenda'],
  ['horario', 'clock', 'Horario'], ['firma', 'signature', 'Foto, firma y sello'], ['perfil', 'id-card', 'Perfil'],
];

export function PaginaMedico() {
  const id = Number(useParams().id) || 0;
  const [sp] = useSearchParams();
  const ir = useNavigate();
  const { datos: op } = useConsulta(CLAVE_OPCIONES, opciones);
  const { datos: m, error, recargar } = useConsulta(claveMedico(id), () => medico(id), { mantener: false });
  const [tab, setTab] = useState(sp.get('tab') ?? 'hoy');
  const [form, setForm] = useState<PedidoForm | null>(null);
  const formYa = useYaAbierto(!!form);
  // Pestañas ya abiertas: siguen montadas (conservan su búsqueda y página) aunque se cambie a otra
  const [vistas, setVistas] = useState<Set<string>>(() => new Set());
  const [cuentas, setCuentas] = useState<Record<string, number>>({});
  const contar = useCallback((k: string) => (n: number) => setCuentas((c) => (c[k] === n ? c : { ...c, [k]: n })), []);
  const cPac = useCallback((n: number) => contar('pacientes')(n), [contar]);
  const cCons = useCallback((n: number) => contar('consultas')(n), [contar]);

  if (error && !m) return <Vacio error icono="stethoscope" titulo={error} extra={<BotonEnlace icono="arrow-left" href="/medicos?vista=directorio">Volver a Médicos</BotonEnlace>} />;
  if (!m || !op || m.id !== id) return <Pagina><Cargando /></Pagina>;
  const s = m.stats;
  const pestanas: PestanaGoo[] = TABS.map(([k, ico, t]) => ({
    valor: k, etiqueta: k === 'hoy' && m.esMio ? 'Mi día' : t, icono: ico, color: 'var(--ck-acc)',
    contador: k === 'hoy' ? s.citasHoy || undefined : k === 'pacientes' ? cuentas.pacientes ?? s.pacientes : k === 'consultas' ? cuentas.consultas ?? s.consultas : undefined,
    aviso: k === 'firma' && (!m.firma || !m.sello) ? 'warn' : k === 'hoy' && s.borradores + s.evaluacionesPend + s.notasPend > 0 ? 'warn' : undefined,
  }));
  const activa = TABS.some(([k]) => k === tab) ? tab : 'hoy';
  if (!vistas.has(activa)) setVistas(new Set(vistas).add(activa));
  const ya = (k: string) => vistas.has(k) || k === activa;
  const panel = (k: string, el: React.ReactNode) => <section className="pt-4" role="tabpanel" aria-label={TABS.find((t) => t[0] === k)?.[2]}><Suspense fallback={<Cargando />}>{el}</Suspense></section>;
  const editar = () => setForm({ id: m.id });
  return (
    <Pagina>
      <Hero m={m} op={op} editar={editar} cambio={() => void recargar()} salir={() => ir('/medicos?vista=directorio')} />
      <PestanasGoo pestanas={pestanas} activa={activa} onCambiar={setTab} url="tab" pegajosa etiqueta="Secciones del médico"
        paneles={{
          hoy: panel('hoy', <Hoy m={m} op={op} activa={activa === 'hoy'} />),
          pacientes: panel('pacientes', ya('pacientes') && <Pacientes m={m} op={op} activa={activa === 'pacientes'} contar={cPac} />),
          consultas: panel('consultas', ya('consultas') && <Consultas m={m} activa={activa === 'consultas'} contar={cCons} />),
          agenda: panel('agenda', ya('agenda') && <Agenda m={m} op={op} activa={activa === 'agenda'} />),
          horario: panel('horario', ya('horario') && <Horario m={m} />),
          firma: panel('firma', ya('firma') && <Firma m={m} />),
          perfil: panel('perfil', ya('perfil') && <Perfil m={m} op={op} editar={editar} />),
        }} />
      {formYa && <Suspense fallback={null}><FormMedico pedido={form} op={op} onCerrar={() => setForm(null)} /></Suspense>}
    </Pagina>
  );
}
