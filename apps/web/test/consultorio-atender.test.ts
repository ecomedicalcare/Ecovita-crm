/**
 * Cierre del Consultorio · «Atender» a alguien sin registrar: con la Agenda ofrece «Abrir la cita»; sin `puede_ver_citas` manda a Recepción y
 * no enseña un enlace que respondería «No tienes permiso». El hook corre dentro de un componente real. Datos FICTICIOS.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ permisos: [] as string[], toast: vi.fn(), navegar: vi.fn(), pedir: vi.fn() }));
const ErrorApi = vi.hoisted(() => class extends Error { constructor(t: string, public codigo?: string) { super(t); } });
vi.mock('react-router-dom', () => ({ useNavigate: () => m.navegar }));
vi.mock('@/kit', () => ({ toast: m.toast }));
vi.mock('@/auth/AuthContext', () => ({ useAuth: () => ({ puede: (p: string) => m.permisos.includes(p) }) }));
vi.mock('@/lib/api', () => ({ ErrorApi }));
vi.mock('../src/modulos/historia/util', () => ({ errorDe: (e: Error) => e.message }));
vi.mock('../src/modulos/consultorio/api', () => ({ atender: m.pedir }));
const { useAtender } = await import('../src/modulos/consultorio/useAtender');

async function atender(permisos: string[], cita = 11) {
  m.permisos = permisos;
  let f!: ReturnType<typeof useAtender>['atender'];
  renderToString(createElement(() => { f = useAtender().atender; return null; }));
  await f(cita);
}
beforeEach(() => { for (const f of [m.toast, m.navegar, m.pedir]) f.mockReset(); });

describe('la cita no tiene un paciente registrado', () => {
  beforeEach(() => { m.pedir.mockRejectedValue(new ErrorApi('Vincúlalo desde la Agenda.', 'sin_paciente')); });
  it('sin la Agenda no ofrece «Abrir la cita»: dice a quién pedírselo', async () => {
    await atender(['puede_ver_consultorio', 'puede_atender_consultorio']);
    expect(m.toast).toHaveBeenCalledExactlyOnceWith('error', expect.stringContaining('Pídele a Recepción'), {});
    expect(m.navegar).not.toHaveBeenCalled();
  });
  it('con la Agenda, el botón abre esa cita', async () => {
    await atender(['puede_ver_citas']);
    const [tono, texto, opciones] = m.toast.mock.calls[0]!;
    expect([tono, texto, opciones.accion.txt]).toEqual(['error', 'Vincúlalo desde la Agenda.', 'Abrir la cita']);
    opciones.accion.fn();
    expect(m.navegar).toHaveBeenCalledExactlyOnceWith('/agenda?cita=11');
  });
});

it('otro error se dice tal cual, sin botón, aunque tenga la Agenda', async () => {
  m.pedir.mockRejectedValue(new ErrorApi('Esta cita es de otro médico.', 'sin_permiso'));
  await atender(['puede_ver_citas']);
  expect(m.toast).toHaveBeenCalledExactlyOnceWith('error', 'Esta cita es de otro médico.', {});
});

it('si se puede atender, abre la consulta y no avisa nada', async () => {
  m.pedir.mockResolvedValue({ id: 77 });
  await atender([]);
  expect(m.pedir).toHaveBeenCalledWith(11);
  expect(m.navegar).toHaveBeenCalledWith('/consultorio/77');
  expect(m.toast).not.toHaveBeenCalled();
});
