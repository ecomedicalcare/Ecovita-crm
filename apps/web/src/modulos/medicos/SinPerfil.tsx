import type { OpcionesMedicos } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import '@/kit/estilos/modulos/medicos.css';

/** «Crea tu perfil de médico» (md-onb): para quien no tiene perfil ni puede ver el directorio. */
export function SinPerfil({ op, crear }: { op: OpcionesMedicos; crear: () => void }) {
  return (
    <div className="ck-page md-page">
      <section className="md-onb ck-card">
        <span className="md-onb__ico"><Icono n="stethoscope" /></span>
        <h1>Crea tu perfil de médico</h1>
        <p>Con tu perfil verás tus citas del día, los pacientes que has atendido con la evolución de cada consulta, tus borradores y controles pendientes, y podrás registrar tu firma y sello para los documentos.</p>
        <ul className="md-onb__list">
          <li><Icono n="calendar-heart" /> Tus citas de hoy, listas para atender</li>
          <li><Icono n="git-commit-vertical" /> La línea de tiempo de cada paciente</li>
          <li><Icono n="signature" /> Firma y sello en certificados y recetas</li>
        </ul>
        {op.autoperfil ? (
          <>
            <Boton variante="primary" tamano="lg" icono="user-round-plus" onClick={crear}>Crear mi perfil</Boton>
            <p className="ck-hint">Queda vinculado a tu usuario. El superadministrador puede revisarlo y editarlo.</p>
          </>
        ) : (
          <p className="ck-hint"><Icono n="shield-check" /> En este centro los perfiles de médico los crea el superadministrador. Pídele que vincule tu perfil a tu usuario.</p>
        )}
      </section>
    </div>
  );
}
