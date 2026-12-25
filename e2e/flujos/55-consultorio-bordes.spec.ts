/**
 * Flujo 55 · Cierre del Consultorio: los bordes de Seguimiento (60 días atrás, 14 adelante, y si el paciente volvió) y de Finalizadas (el día
 * empieza a las 00:00 y termina a las 23:59) con la base de verdad. Datos FICTICIOS.
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { hoy, sesion, type Sesion } from './api';

/** El día `n` contado desde hoy (AAAA-MM-DD). */
const dia = (n: number) => new Date(Date.parse(`${hoy()}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
// Finalizar no acepta un control vencido ni deja elegir la hora del cierre: el paso del tiempo se simula en la base ficticia
const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', "SET TIME ZONE 'America/Santo_Domingo'", '-c', q], { encoding: 'utf8' }).trim();
const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
/** Las citas de cada prueba van a la papelera al terminar: nadie se queda esperando en la sala para las demás. */
const citas: number[] = [];
test.afterEach(async ({ request }) => {
  const s = await sesion(request);
  for (const id of citas.splice(0)) await s.enviar('agenda/eliminar', { id, motivo: 'Fin de la prueba' });
});
interface Pac { id: number; apellido: string }
const paciente = async (s: Sesion): Promise<Pac> => {
  const apellido = `Ficticio ${letras()}`;
  return { id: Number((await s.enviar('pacientes', { nombre: 'Borde', apellido, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` })).id), apellido };
};
/** Abre la consulta de una cita de hoy. */
async function abrir(s: Sesion, p: Pac, medico = 9001) {
  const c = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), paciente_id: p.id, nombre: 'Borde', apellido: p.apellido, telefono: '809-555-0101', fecha: hoy(), hora: '07:00', medico_id: medico,
    estudios: [{ estudio: 'Consulta general', costo: 0, medico_id: medico }], forzar: true });
  citas.push(Number(c.id));
  await s.enviar('agenda/flujo', { id: c.id, paso: 'llegada' });
  return { id: Number((await s.enviar('consultorio/atender', { cita_id: c.id })).id), cita: Number(c.id), medico };
}
const cierre = (c: { id: number; cita: number; medico: number }, mas = {}) => ({ id: c.id, cita_id: c.cita, medico_id: c.medico, tipo_consulta: 'control', motivo_consulta: 'Control ficticio', diagnostico_nombre: 'Hipertensión', ...mas });
type Fila = { consulta_id: number; dias: number | null; estado: string; fecha: string };
const lista = async (s: Sesion, cual: 'seguimiento' | 'finalizadas' | 'consulta', filtro = '') => (await s.leer(`consultorio/bandeja?medico=9001${filtro}`)).filas[cual] as Fila[];

test('Seguimiento: de 60 días vencido a 14 por venir, ni uno más', async ({ request }) => {
  const s = await sesion(request);
  const c = await abrir(s, await paciente(s));
  // Un control vencido no se firma; hoy sí
  const r = await request.post('/api/consultorio/finalizar', { headers: s.headers, data: cierre(c, { proximo_control: dia(-1) }) });
  expect(r.status()).toBe(400);
  expect(await r.text()).toContain('hoy o una fecha futura');
  await s.enviar('consultorio/finalizar', cierre(c, { proximo_control: hoy() }));
  const ver = async () => (await lista(s, 'seguimiento')).find((f) => f.consulta_id === c.id);
  expect(await ver()).toMatchObject({ dias: 0, estado: 'proximo', fecha: hoy() });
  for (const [n, estado] of [[14, 'proximo'], [15, null], [-1, 'vencido'], [-60, 'vencido'], [-61, null]] as const) {
    sql(`UPDATE clinico.hc_consultas SET proximo_control = '${dia(n)}' WHERE id = ${c.id}`);
    const f = await ver();
    if (estado) expect(f, `${n} días`).toMatchObject({ dias: n, estado, fecha: dia(n) });
    else expect(f, `${n} días`).toBeUndefined();
  }
});

test('Seguimiento: sale de la lista si volvió con el mismo médico, y vuelve si esa consulta se descarta', async ({ request }) => {
  const s = await sesion(request), p = await paciente(s);
  const una = await abrir(s, p);
  // Un borrador con control todavía no es un seguimiento
  await s.enviar('consultorio/guardar', cierre(una, { proximo_control: dia(7) }));
  const esta = async (id: number) => (await lista(s, 'seguimiento')).some((f) => f.consulta_id === id);
  expect(await esta(una.id)).toBe(false);
  await s.enviar('consultorio/finalizar', cierre(una, { proximo_control: dia(7) }));
  expect(await esta(una.id)).toBe(true);
  // Verse con otro médico no es su control
  const otra = await abrir(s, p, 9002);
  expect(await esta(una.id)).toBe(true);
  await s.enviar('consultorio/descartar', { id: otra.id });
  const dos = await abrir(s, p);
  expect(await esta(una.id)).toBe(false);
  await s.enviar('consultorio/descartar', { id: dos.id });
  expect(await esta(una.id)).toBe(true);
});

test('Finalizadas: cada consulta sale solo el día en que se cerró', async ({ request }) => {
  const s = await sesion(request);
  const c = await abrir(s, await paciente(s));
  const esta = async (n: number) => (await lista(s, 'finalizadas', `&fecha=${dia(n)}`)).some((f) => f.consulta_id === c.id);
  expect(await esta(0)).toBe(false);
  await s.enviar('consultorio/finalizar', cierre(c));
  expect((await lista(s, 'finalizadas')).find((f) => f.consulta_id === c.id)).toMatchObject({ estado: 'finalizada', dias: null });
  expect((await lista(s, 'consulta')).some((f) => f.consulta_id === c.id)).toBe(false);
  // [cierre, fecha de la consulta] → el día en que sale: el primer y el último segundo cuentan, y sin cierre manda la consulta
  const casos: [string | null, string, number][] = [
    [`${dia(-1)} 00:00:00`, `${dia(-1)} 00:00:00`, -1], [`${dia(-1)} 23:59:59.9`, `${dia(-1)} 10:00:00`, -1], [`${hoy()} 00:00:00`, `${dia(-1)} 23:50:00`, 0], [null, `${dia(-2)} 23:59:59`, -2],
  ];
  for (const [cerrada, fecha, cuando] of casos) {
    sql(`UPDATE clinico.hc_consultas SET cerrada_en = ${cerrada ? `'${cerrada}'` : 'NULL'}, fecha_consulta = '${fecha}' WHERE id = ${c.id}`);
    for (const n of [-3, -2, -1, 0]) expect(await esta(n), `cerrada ${cerrada}, el día ${n}`).toBe(n === cuando);
  }
});
