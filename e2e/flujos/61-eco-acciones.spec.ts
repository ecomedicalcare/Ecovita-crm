/**
 * Flujo 61 · eco-6: Eco hace cosas por la persona, siempre con «Sí, hazlo» antes. Anota, completa y cambia de día una tarea;
 * confirma una cita y marca su llegada; todo se deshace, y sin permiso no se hace ni se enseña. Datos FICTICIOS; deja todo como estaba.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

test('la API: propone sin tocar nada, hace, deshace y respeta los permisos', async ({ request }) => {
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico'), sufijo = String(Date.now()).slice(-6), pide = (texto: string) => s.enviar('eco/preguntar', { texto });
  const buscar = async () => (await s.leer(`tareas/bandeja?estado=pendientes&q=zafiro${sufijo}`)).tareas;
  const r = await pide(`recuérdame revisar el zafiro${sufijo} mañana a las 9`);
  expect(r).toMatchObject({ titulo: '¿Lo hago?', turno: null, propuesta: { pedido: { que: 'tarea_crear', titulo: `Revisar el zafiro${sufijo}`, hora: '09:00' } } });
  expect(await buscar()).toHaveLength(0);
  const { deshacer } = await s.enviar('eco/hacer', { pedido: r.propuesta.pedido });
  // Repetir el mismo pedido no crea otra
  expect((await s.enviar('eco/hacer', { pedido: r.propuesta.pedido })).deshacer).toEqual(deshacer);
  expect(await buscar()).toMatchObject([{ id: deshacer.id, hora: '09:00' }]);
  const mueve = await pide(`pasa la tarea del zafiro${sufijo} a las 4 pm`), movida = await s.enviar('eco/hacer', { pedido: mueve.propuesta.pedido });
  expect(await buscar()).toMatchObject([{ hora: '16:00' }]);
  await s.enviar('eco/hacer', { deshacer: movida.deshacer });
  expect(await buscar()).toMatchObject([{ hora: '09:00' }]);
  const hecha = await s.enviar('eco/hacer', { pedido: (await pide(`ya hice la tarea del zafiro${sufijo}`)).propuesta.pedido });
  expect(await buscar()).toHaveLength(0);
  await s.enviar('eco/hacer', { deshacer: hecha.deshacer });
  expect(await buscar()).toHaveLength(1);
  await s.enviar('eco/hacer', { deshacer });
  expect(await buscar()).toHaveLength(0);

  const { id } = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), nombre: 'Zafiro', apellido: `Ficticio ${sufijo}`, telefono: `809555${sufijo.slice(-4)}`, fecha: hoy(), hora: '09:00', estado: 'pendiente', estudios: [{ estudio: 'Prueba', costo: 0 }], forzar: true, forzar_horario: true });
  const estado = async () => (await s.leer(`agenda/cita?id=${id}`)).cita.estado;
  try {
    expect((await medico.enviar('eco/hacer', { pedido: { que: 'cita_confirmar', id: 999999 } }, 403)).error).toBeTruthy();
    const c = await s.enviar('eco/preguntar', { pedido: { que: 'cita_confirmar', id } });
    expect(c.voz).not.toContain('Zafiro');
    const conf = await s.enviar('eco/hacer', { pedido: c.propuesta.pedido });
    expect(await estado()).toBe('confirmada');
    await s.enviar('eco/hacer', { pedido: c.propuesta.pedido }, 409);
    await s.enviar('eco/hacer', { deshacer: conf.deshacer });
    expect(await estado()).toBe('pendiente');
    const lleg = await s.enviar('eco/hacer', { pedido: { que: 'cita_llegada', id } });
    expect(await estado()).toBe('confirmada');
    await s.enviar('eco/hacer', { deshacer: lleg.deshacer });
    expect(await estado()).toBe('pendiente');
  } finally { await s.enviar('agenda/estado', { id, estado: 'cancelada' }); }
  // Lo que Eco no hace no existe como pedido: cobrar sigue siendo de la persona
  await s.enviar('eco/hacer', { pedido: { que: 'cita_cobrar', id } }, 422);
});

test('la pantalla: «No» no hace nada, «Sí, hazlo» se toca o se escribe, y se deshace', async ({ page, request }) => {
  const s = await sesion(request), clave = `opalo${String(Date.now()).slice(-6)}`, cuantas = async () => (await s.leer(`tareas/bandeja?estado=pendientes&q=${clave}`)).total;
  await entrar(page);
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto('/tareas');
  await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
  const eco = page.getByRole('dialog', { name: 'Eco' }), campo = eco.getByRole('textbox', { name: 'Escribe tu pregunta' });
  const decir = async (t: string) => { await campo.fill(t); await campo.press('Enter'); };
  await decir(`recuérdame comprar ${clave} mañana`);
  await expect(eco.getByText('Crear esta tarea para ti')).toBeVisible();
  await eco.getByRole('button', { name: 'No, déjalo' }).click();
  await expect(eco.getByText('Está bien, no hice nada.')).toBeVisible();
  expect(await cuantas()).toBe(0);
  await decir(`recuérdame vender ${clave} mañana a las 10`);
  await expect(eco.getByRole('button', { name: 'Sí, hazlo' })).toBeVisible();
  await decir('sí, hazlo');
  await expect(eco.getByText('Listo, la anoté en tus tareas.')).toBeVisible();
  expect(await cuantas()).toBe(1);
  await eco.getByRole('button', { name: 'Deshacer' }).click();
  await expect(eco.getByText('Lo deshice. Todo quedó como estaba.')).toBeFocused();
  expect(await cuantas()).toBe(0);
});
