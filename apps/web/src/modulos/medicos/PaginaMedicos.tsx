import { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Cargando, Pagina, Vacio, useYaAbierto, Reintentar } from '@/kit';
import '@/estilos/modulos-propios.css';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_OPCIONES, opciones } from './api';
import { Directorio } from './Directorio';
import type { PedidoForm } from './FormMedico';
import { SinPerfil } from './SinPerfil';

// M4: el formulario baja solo cuando se abre
const FormMedico = lazy(() => import('./FormMedico').then((m) => ({ default: m.FormMedico })));

/**
 * /medicos (medicos.php sin parámetros): el consultorio del médico vinculado a mi usuario; si no tengo y puedo ver a todos,
 * el directorio (?vista=directorio lo fuerza); si no, «Crea tu perfil de médico». ?nuevo=1 (con &usuario=ID desde
 * Usuarios o Mi perfil) abre «Nuevo médico»; ?mi_perfil=1 abre «Crear mi perfil».
 */
export function PaginaMedicos() {
  const [sp, setSp] = useSearchParams();
  const { datos: op, error, recargar } = useConsulta(CLAVE_OPCIONES, opciones);
  const [form, setForm] = useState<PedidoForm | null>(null);
  const formYa = useYaAbierto(!!form);

  useEffect(() => {
    if (!op) return;
    const usuario = Number(sp.get('usuario')) || undefined;
    if (sp.get('nuevo') && op.perm.crearOtros) setForm({ id: null, usuario });
    else if (sp.get('mi_perfil') && !op.mio && op.autoperfil) setForm({ id: null, propio: true });
    else return;
    const s = new URLSearchParams(sp);
    ['nuevo', 'mi_perfil', 'usuario'].forEach((k) => s.delete(k));
    setSp(s, { replace: true });
  }, [op, sp, setSp]);

  if (error && !op) return <Vacio error icono="stethoscope" titulo={error} extra={<Reintentar fn={recargar} />} />;
  if (!op) return <Pagina><Cargando /></Pagina>;
  const directorio = sp.get('vista') === 'directorio' && op.perm.todos;
  if (op.mio && !directorio && !form) return <Navigate to={`/medicos/${op.mio.id}`} replace />;
  return (
    <>
      {op.perm.todos ? <Directorio op={op} abrirForm={setForm} /> : <SinPerfil op={op} crear={() => setForm({ id: null, propio: true })} />}
      {formYa && <Suspense fallback={null}><FormMedico pedido={form} op={op} onCerrar={() => setForm(null)} /></Suspense>}
    </>
  );
}
