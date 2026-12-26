/**
 * Flujo 68 · eco-13: Eco registra un paciente y crea, mueve y cancela su cita, siempre con «Sí, hazlo» antes. Pregunta lo que falta,
 * entiende «muévela» y no agenda encima de otra. Datos FICTICIOS; lo creado queda en la papelera.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion, type Sesion } from './api';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Un día hábil dentro de `n` días y cómo se dice. */
const dentroDe = (n: number) => { const d = new Date(`${hoy()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1); return { iso: d.toISOString().slice(0, 10), dicho: `el ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}` }; };
const LETRAS = 'bcdfghjklm', letras = () => String(Date.now()).slice(-6).replace(/\d/g, (x) => LETRAS[Number(x)]!);
async function estudio(s: Sesion, nombre: string) {
  const cat = await s.enviar('items/guardar_categoria', { nombre: `Eco ${nombre}`, tipo_item: 'servicio' }), uni = await s.enviar('items/guardar_unidad', { nombre: `Unidad ${nombre}`, abreviatura: 'est' });
  return (await s.enviar('items/guardar', { nombre, tipo_item: 'servicio', categoria_id: cat.id, unidad_id: uni.id, precio: 1500, duracion_minutos: 30 })).id as number;
}
const quitarEstudio = (s: Sesion, id: number) => s.enviar('items/eliminar', { ids: [id], motivo: 'Limpieza de la prueba e2e de Eco' });

test('la API: registra, agenda, mueve y cancela; pregunta lo que falta y respeta horarios y permisos', async ({ request }) => {
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico'), x = letras(), dia = dentroDe(9), otro = dentroDe(16), tel = `809-55${String(Date.now()).slice(-1)}-${String(Date.now()).slice(-4)}`;
  const pide = (texto: string, contexto?: unknown) => s.enviar('eco/preguntar', { texto, contexto }), hace = (r: any) => s.enviar('eco/hacer', { pedido: r.propuesta.pedido });
  const item = await estudio(s, `Topacio${x} abdominal`);
  let cita = 0, paciente = 0;
  try {
    // Registrar: lo que falta se pregunta de uno en uno
    const r1 = await pide(`registra un paciente nuevo, Berilo Ficticio${x}`);
    expect(r1).toMatchObject({ titulo: '¿Cuál es el teléfono de Berilo?', voz: '¿Cuál es el teléfono?', pendiente: { que: 'paciente_crear', apellido: `Ficticio${x}` } });
    const r2 = await pide(`es el ${tel}`, { pedido: r1.pendiente, falta: true });
    expect(r2.elegir.map((e: any) => e.txt)).toEqual(['Mujer', 'Hombre']);
    const r3 = await pide('hombre', { pedido: r2.pendiente, falta: true });
    expect(r3.propuesta.filas).toMatchObject([{ valor: 'Berilo' }, { valor: `Ficticio${x}` }, { valor: tel }, {}, { valor: 'Hombre' }]);
    const reg = await hace(r3);
    paciente = reg.contexto.paciente;
    expect((await hace(r3)).contexto.paciente, 'un segundo toque no crea otro').toBe(paciente);
    // El mismo otra vez: no se repite
    expect(await pide(`registra un paciente nuevo, Berilo Ficticio${x}, teléfono ${tel}, hombre`)).toMatchObject({ titulo: 'Puede que ya esté registrado' });

    // Agendar: «agéndale» es quien se acaba de registrar
    const c1 = await pide(`agéndale un topacio${x} ${dia.dicho} a las 3`, reg.contexto);
    expect(c1.titulo, JSON.stringify(c1)).toBe('¿Con quién?');
    const c2 = await pide('sin médico', { pedido: c1.pendiente, falta: true });
    expect(c2.propuesta).toMatchObject({ titulo: 'Agendar esta cita', pedido: { que: 'cita_crear', paciente, estudio: item, medico: 0, fecha: dia.iso, hora: '15:00' } });
    const hecha = await hace(c2);
    expect(hecha.texto).toContain('Berilo');
    for (const h of [reg, hecha]) expect(h.voz, 'en voz alta no se dice quién es').not.toMatch(/Berilo|Ficticio/);
    // Un nombre que todavía no es de nadie no queda guardado como pregunta
    expect((await pide('se llama yubelkis', { pedido: r2.pendiente, falta: true })).turno).toBeNull();
    cita = hecha.contexto.cita;
    expect((await hace(c2)).contexto.cita, 'un segundo toque no crea otra').toBe(cita);
    expect((await s.leer(`agenda/cita?id=${cita}`)).cita).toMatchObject({ estado: 'pendiente', paciente_id: paciente });

    // Esa hora ya está ocupada: ofrece las libres y no propone encima. Con un nombre casi igual, pregunta
    const choca = await pide(`agenda a Berilo Ficticio${x} de topacio${x} ${dia.dicho} a las 3`);
    const choca2 = await pide('sin médico', { pedido: choca.pendiente, falta: true });
    expect(choca2).toMatchObject({ titulo: 'A esa hora no se puede' });
    expect(choca2.propuesta).toBeUndefined();
    expect(choca2.elegir[0].pedido).toMatchObject({ que: 'cita_crear', fecha: dia.iso });
    expect(JSON.stringify(await pide(`crea una cita para Verilo Fictisio${x} de topacio${x}`))).toContain(`Berilo Ficticio${x}`);

    // Mover: «muévela» es la de recién; con solo la hora, el mismo día. Y corregir antes de aceptar
    const m1 = await pide(`muévela para ${otro.dicho} a las 10`, hecha.contexto);
    expect(m1.propuesta.pedido).toEqual({ que: 'cita_mover', id: cita, fecha: otro.iso, hora: '10:00' });
    const m2 = await pide('mejor a las 11', { pedido: m1.propuesta.pedido });
    expect(m2.propuesta.pedido).toEqual({ que: 'cita_mover', id: cita, fecha: otro.iso, hora: '11:00' });
    const movida = await hace(m2), donde = async () => (await s.leer(`agenda/cita?id=${cita}`)).cita;
    expect(JSON.stringify(await donde())).toContain(`${otro.iso} 11:00`);
    await s.enviar('eco/hacer', { deshacer: movida.deshacer });
    expect(JSON.stringify(await donde())).toContain(`${dia.iso} 15:00`);
    expect((await pide(`mueve la cita de Berilo Ficticio${x}`)).elegir.length).toBeGreaterThan(0);

    // Cancelar, con el aviso a la vista, y devolverla
    const k = await pide(`cancela la cita de Berilo Ficticio${x}`);
    expect(k.propuesta).toMatchObject({ titulo: 'Cancelar esta cita', pedido: { que: 'cita_cancelar', id: cita } });
    expect(k.propuesta.filas.at(-1).txt).toBe('Aviso');
    expect(k.voz).not.toContain('Berilo');
    const cancelada = await hace(k);
    expect((await donde()).estado).toBe('cancelada');
    await s.enviar('eco/hacer', { deshacer: cancelada.deshacer });
    expect((await donde()).estado).toBe('pendiente');

    // Sin permiso no se hace ni se enseña
    for (const pedido of [m2.propuesta.pedido, c2.propuesta.pedido, r3.propuesta.pedido]) await medico.enviar('eco/hacer', { pedido }, 403);
    // Una pregunta de verdad no se toma por respuesta
    expect((await pide('cómo anulo una factura', { pedido: r1.pendiente, falta: true })).pendiente).toBeUndefined();
    // Con una cita, su ficha no se quita; sin ella, sí
    await s.enviar('eco/hacer', { deshacer: reg.deshacer }, 409);
    await s.enviar('eco/hacer', { deshacer: hecha.deshacer });
    cita = 0;
    await s.enviar('eco/hacer', { deshacer: reg.deshacer });
    paciente = 0;
  } finally {
    if (cita) await s.enviar('agenda/eliminar', { id: cita, motivo: 'Limpieza' });
    if (paciente) await s.enviar('pacientes/papelera', { ids: [paciente], motivo: 'Limpieza' });
    await quitarEstudio(s, item);
  }
});

test('la pantalla: «mejor a las 11» corrige la propuesta y «muévela» sigue con la misma cita', async ({ page, request }) => {
  const s = await sesion(request), x = letras(), dia = dentroDe(23), otro = dentroDe(30), item = await estudio(s, `Zafiro${x}`);
  const hechas: { deshacer: unknown }[] = [];
  page.on('response', async (r) => { if (r.url().endsWith('/api/eco/hacer') && r.ok()) hechas.push(await r.json()); });
  try {
    await entrar(page);
    await page.goto('/tareas');
    await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
    const eco = page.getByRole('dialog', { name: 'Eco' }), campo = eco.getByRole('textbox', { name: 'Escribe tu pregunta' }), di = async (t: string) => { await campo.fill(t); await campo.press('Enter'); };
    await di(`registra un paciente nuevo, Onix Ficticio${x}, teléfono 829-55${x.length}-${String(Date.now()).slice(-4)}, hombre`);
    await eco.getByRole('button', { name: 'Sí, hazlo' }).last().click();
    await expect.poll(() => hechas.length).toBe(1);
    await di(`agéndale un zafiro${x} ${dia.dicho} a las 9`);
    await expect(eco.getByText('¿Con quién?')).toBeVisible();
    await di('sin médico');
    await expect(eco.getByText('Agendar esta cita')).toBeVisible();
    await di('mejor a las 11');
    await expect(eco.getByText('11:00').last()).toBeVisible();
    await di('sí, hazlo');
    await expect.poll(() => hechas.length).toBe(2);
    await di(`muévela para ${otro.dicho} a las 10`);
    await expect(eco.getByText('10:00').last()).toBeVisible();
    await eco.getByRole('button', { name: 'Sí, hazlo' }).last().click();
    await expect.poll(() => hechas.length).toBe(3);
  } finally {
    for (const h of hechas.reverse()) if (h.deshacer) await s.enviar('eco/hacer', { deshacer: h.deshacer });
    await quitarEstudio(s, item);
  }
});
