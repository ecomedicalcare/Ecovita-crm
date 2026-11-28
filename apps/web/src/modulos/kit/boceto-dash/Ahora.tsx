import { Boton, Dock, Icono } from '@/kit';
import { URGENTES } from './datos';

/**
 * Frase de estado con la secuencia «¿Qué cambió? → ¿Por qué? → ¿Qué hago?» (plan §6b-C): sale de reglas fijas; Eco IA la
 * redactará después con los mismos permisos. Siempre trae una acción. Debajo, la cola de lo urgente (cada chip abre el
 * lugar exacto) y los accesos rápidos del perfil (Dock del kit).
 */
const FRASES: Record<string, { cambio: string; porque: string; accion: string }> = {
  general: {
    cambio: 'Hoy llevas 18 citas, 3 más que un sábado normal, y la sala se llena a las 10 a. m.',
    porque: 'La jornada de la empresa de prueba trajo 6 evaluaciones extra.',
    accion: 'Abrir la agenda de las 10',
  },
  medico: {
    cambio: 'Tienes 9 pacientes hoy y 4 informes de PACS esperan tu firma.',
    porque: 'Dos son de ayer y vencen las 48 h de entrega a las 2 p. m.',
    accion: 'Firmar los informes',
  },
};

export function FraseEstado({ perfil }: { perfil: string }) {
  const f = FRASES[perfil] ?? FRASES.general!;
  return (
    <section className="bd-frase" aria-label="Resumen de ahora">
      <span className="bd-frase__ico" aria-hidden="true"><Icono n="sparkles" /></span>
      <p>
        <b>{f.cambio}</b> <span>{f.porque}</span>
      </p>
      <Boton variante="ghost" tamano="sm" icono="arrow-right">{f.accion}</Boton>
    </section>
  );
}

export function ColaUrgente({ perfil }: { perfil: string }) {
  const lista = perfil === 'medico' ? URGENTES.filter((u) => u.permiso !== 'puede_ver_finanzas') : URGENTES;
  return (
    <section className="bd-cola" aria-label="Lo urgente">
      <h2 className="bd-sec__t"><Icono n="bell" />Lo urgente <small>{lista.length}</small></h2>
      <ul className="bd-cola__lista">
        {lista.map((u) => (
          <li key={u.t}>
            <button type="button" className={`bd-urg is-${u.tono}`}>
              <Icono n={u.icono} /><b>{u.n}</b><span>{u.t}</span><Icono n="arrow-right" className="bd-urg__ir" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ACCESOS: Record<string, [string, string][]> = {
  general: [['calendar-days', 'Agenda'], ['users', 'Pacientes'], ['monitor', 'PACS'], ['badge-check', 'Certificados'], ['coins', 'Ventas'], ['chart-column', 'Reportes'], ['user-cog', 'Usuarios'], ['settings', 'Configuraciones']],
  medico: [['calendar-days', 'Agenda'], ['users', 'Pacientes'], ['file-text', 'Historia clínica'], ['activity', 'Notas'], ['monitor', 'PACS'], ['list', 'Recetas'], ['badge-check', 'Certificados'], ['heart-pulse', 'Evaluación']],
};

export function Accesos({ perfil }: { perfil: string }) {
  const a = ACCESOS[perfil] ?? ACCESOS.general!;
  return <Dock etiqueta="Accesos rápidos" accesos={a.map(([icono, etiqueta]) => ({ id: etiqueta, icono, etiqueta, onClick: () => undefined }))} />;
}
