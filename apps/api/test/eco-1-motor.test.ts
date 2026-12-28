/**
 * eco-1 · Eco gratis: lo que entiende, lo que no adivina, los permisos y lo que guarda. Todo local, sin IA y sin base.
 */
import { MODULOS_MENU_ECOGNIA } from '@ecovita/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ ins: [] as Record<string, unknown>[], frases: [] as { tema: string; frase: string }[], sel: [] as string[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { if (q.includes('INSERT INTO sistema.eco_preguntas')) { m.ins.push(p); return { id: m.ins.length }; } return null; }),
  sel: vi.fn(async (q: string) => { m.sel.push(q); return q.includes('eco_frases') ? m.frases : q.includes('GROUP BY estado') ? [{ estado: 'pendiente', n: 3 }, { estado: 'cancelada', n: 1 }] : []; }),
  ej: vi.fn(async () => 1), num: vi.fn(async () => 0), tx: vi.fn(),
}));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (_k: string, d: number) => d), cfgTexto: vi.fn(async () => ''), cfg: vi.fn(async () => ''), cfgBool: vi.fn(async () => true) }));
vi.mock('../src/modulos/eco/semana', () => ({ semana: async () => 'dato' }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar']
  .map((k) => [k, vi.fn(async (_q: unknown, p: { dicho: string } | null) => `${k} ${p?.dicho ?? ''}. Debe Ana Ficticia`)])));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));

const { preguntar, inicio } = await import('../src/modulos/eco/responder');
const { TEMAS, temaPorId, moduloDePagina, SUGERIDOS } = await import('../src/modulos/eco/guia');
const { decidir, indexar, leer, puntuar } = await import('../src/modulos/eco/motor');
const { sacarFecha } = await import('../src/modulos/eco/fechas');
const { limpiarPregunta, normalizar } = await import('../src/modulos/eco/texto');
const { olvidarFrases } = await import('../src/modulos/eco/registro');

const HOY = '2026-12-25'; // viernes
const ix = indexar(TEMAS);
const responde = (t: string, pagina = '') => { const d = decidir(puntuar(leer(t, ix, HOY), ix, moduloDePagina(pagina))); return d.tipo === 'respuesta' ? d.tema.id : d.tipo === 'opciones' ? d.temas.map((x) => x.id) : null; };
const q = (permisos: string[], rol = 'usuario') => ({ uid: 7, claims: { rol, permisos } }) as never;
beforeEach(() => { m.ins = []; m.sel = []; m.frases = []; olvidarFrases(); });

describe('entiende lo que la gente escribe', () => {
  // Frases que NO están en la guía: con otras palabras, faltas y sin tildes
  it.each([
    ['¿Cómo le pongo una cita a un paciente?', 'agenda.crear'], ['como agendo una sono', 'agenda.crear'], ['quiero crear una sita nueva', 'agenda.crear'],
    ['tengo que mover una cita para el viernes', 'agenda.mover'], ['como cambio la hora de la cita de hoy', 'agenda.mover'], ['reprogramar cita', 'agenda.mover'],
    ['el pasiente no vino hoy', 'agenda.falto'], ['no me deja cancelar la cita', 'agenda.cancelar'], ['ya llego el paciente que hago', 'agenda.llegada'],
    ['cuantas citas tenemos mañana', 'agenda.dato_citas'], ['¿cuántas citas hay el lunes?', 'agenda.dato_citas'], ['quien es el proximo paciente', 'agenda.dato_proxima'],
    ['hay algun hueco libre mañana', 'agenda.hueco'], ['mandarle un recordatorio por whatsapp', 'agenda.recordar'], ['cobre mal, era con tarjeta, cambiar metodo de pago', 'agenda.corregir_cobro'],
    ['como registro a un paciente nuevo', 'pacientes.crear'], ['me sale que el paciente ya existe', 'pacientes.duplicado'], ['corregir cedula del paciente', 'pacientes.editar'],
    ['como paso los pacientes a excel', 'pacientes.exportar'], ['leer la cedula con camara', 'pacientes.escanear'], ['cuantos pacientes nuevos hubo este mes', 'pacientes.dato_nuevos'],
    ['como hago una factura', 'ventas.crear'], ['anular factura', 'ventas.anular'], ['como hago el cuadre de caja', 'ventas.cerrar_caja'], ['cuadrar caja', 'ventas.cerrar_caja'],
    ['¿quién me debe dinero?', 'ventas.por_cobrar'], ['abrir caja', 'ventas.abrir_caja'], ['hacerle una cotizacion a un cliente', 'ventas.cotizacion'], ['devolverle el dinero a un cliente', 'ventas.nota_credito'],
    ['mandar factura por wasap', 'ventas.enviar'], ['cambiar contraseña', 'general.clave'], ['se me olvido la clave', 'general.olvide'], ['modo oscuro', 'general.tema'], ['que sabes hacer', 'general.eco'],
    ['donde está inventario', 'modulo.inventario'], ['nomina', 'modulo.nomina'], ['llévame a recetas', 'modulo.recetas'], ['registrar un gasto', 'gasto.registrar'],
    ['quiero un recorrido', 'general.recorrido'], ['soy nueva, como empiezo', 'general.recorrido'], ['recorrido de pacientes', 'recorrido.pacientes'], ['hazme un tour de inventario', 'recorrido.inventario'], ['enséñame el módulo de nómina', 'recorrido.nomina'],
    // eco-2 · dinero y facturación electrónica
    ['¿cuánto vendimos ayer?', 'ventas.cifras'], ['cuanto se facturo el mes pasado', 'ventas.cifras'], ['cuanto hemos cobrado hoy', 'ventas.cobrado'], ['cuanto dinero entro ayer', 'ventas.cobrado'],
    ['cuanto me deben los clientes', 'ventas.por_cobrar'], ['cuanto le debemos a los suplidores', 'finanzas.por_pagar'], ['cuanto gastamos el mes pasado', 'finanzas.gastos'], ['cuanto ganamos este año', 'finanzas.ganancia'],
    ['cual fue la utilidad del trimestre pasado', 'finanzas.ganancia'], ['cuanto dinero tengo en el banco', 'finanzas.disponible'], ['cuanto itbis me toca pagar este mes', 'finanzas.itbis'], ['cuantos ncf me quedan', 'finanzas.secuencias'],
    ['hay facturas electronicas rechazadas', 'ecf.estado'], ['la dgii me rechazo una factura que hago', 'ecf.rechazada'], ['como saco el 606', 'finanzas.606'], ['como anulo una factura electronica', 'ventas.anular'],
  ])('«%s»', (t, id) => expect(responde(t)).toBe(id));

  it('cada tema se encuentra con todas sus frases', () => {
    const mal = TEMAS.filter((t) => !t.id.startsWith('modulo.')).flatMap((t) => t.frases.filter((f) => { const r = responde(f); return Array.isArray(r) ? f !== 'cobrar' : r !== t.id; }).map((f) => `${f} → ${String(responde(f))} (era ${t.id})`));
    expect(mal).toEqual([]);
  });
  it('cada módulo del menú se encuentra por su nombre', () => {
    const mal = MODULOS_MENU_ECOGNIA.filter((x) => !x.oculto && !x.soon && x.u).filter((x) => { const r = responde(`${x.k.startsWith('cfg_') ? 'configuracion de' : 'abrir'} ${x.l}`); return Array.isArray(r) ? !r.includes(`modulo.${x.k}`) : r !== `modulo.${x.k}`; }).map((x) => `${x.l} → ${String(responde(`${x.k.startsWith('cfg_') ? 'configuracion de' : 'abrir'} ${x.l}`))}`);
    expect(mal).toEqual([]);
  });
});

describe('no adivina', () => {
  it('entre cobrar una cita y cobrar una factura, pregunta cuál', () => expect(responde('como cobro')).toEqual(expect.arrayContaining(['agenda.cobrar', 'ventas.cobrar'])));
  it('la pantalla abierta desempata', () => { expect(responde('como cobro', '/ventas')).toBe('ventas.cobrar'); });
  it.each(['cual es la capital de francia', 'que hora es en tokio', 'receta de pollo al horno con papas', 'asdfgh', 'quien gano el juego de pelota anoche'])('«%s» no recibe una respuesta inventada', (t) => {
    const r = responde(t); expect(typeof r).not.toBe('string');
  });
});

describe('fechas', () => {
  it.each([['citas de hoy', '2026-12-25', '2026-12-25'], ['citas de mañana', '2026-12-26', '2026-12-26'], ['pasado mañana', '2026-12-27', '2026-12-27'], ['el lunes', '2026-12-28', '2026-12-28'],
    ['el viernes', '2027-01-01', '2027-01-01'], ['el lunes pasado', '2026-12-21', '2026-12-21'], ['esta semana', '2026-12-21', '2026-12-27'], ['este mes', '2026-12-01', '2026-12-31'],
    ['el mes pasado', '2026-11-01', '2026-11-30'], ['el 3/1/2027', '2027-01-03', '2027-01-03'],
    ['este trimestre', '2026-10-01', '2026-12-31'], ['el trimestre pasado', '2026-07-01', '2026-09-30'], ['los últimos 30 días', '2026-11-26', '2026-12-25']])('«%s»', (t, d, h) => expect(sacarFecha(normalizar(t), HOY).periodo).toMatchObject({ desde: d, hasta: h }));
  it('«por la mañana» no es mañana, y 31/02 no es una fecha', () => { expect(sacarFecha('por la manana', HOY).periodo).toBeNull(); expect(sacarFecha(normalizar('31/02'), HOY).periodo).toBeNull(); });
});

describe('fechas dichas de otra forma', () => {
  const f = (t: string) => sacarFecha(normalizar(t), HOY);
  it.each([['el 28 de diciembre', '2026-12-28', '2026-12-28'], ['el día 28', '2026-12-28', '2026-12-28'], ['el 28', '2026-12-28', '2026-12-28'], ['el 3 de enero', '2027-01-03', '2027-01-03'],
    ['3/1', '2027-01-03', '2027-01-03'], ['28/12', '2026-12-28', '2026-12-28'], ['enero de 2027', '2027-01-01', '2027-01-31'], ['en noviembre', '2026-11-01', '2026-11-30'], ['el mes que viene', '2027-01-01', '2027-01-31'],
    ['el próximo mes', '2027-01-01', '2027-01-31'], ['este año', '2026-01-01', '2026-12-31'], ['el año pasado', '2025-01-01', '2025-12-31'], ['el fin de semana', '2026-12-26', '2026-12-27'],
    ['del 1 al 5 de enero', '2027-01-01', '2027-01-05'], ['del 28 al 30', '2026-12-28', '2026-12-30'], ['primero de enero', '2027-01-01', '2027-01-01']])('«%s»', (t, d, h) => expect(f(t)).toMatchObject({ dudosa: false, periodo: { desde: d, hasta: h } }));
  it.each(['a las 8:10', 'a las 3 pm', 'hoy a las 8:10'])('la hora no es una fecha: «%s»', (t) => { const r = f(t); expect(r.dudosa).toBe(false); expect(r.periodo?.desde ?? HOY).toBe(HOY); });
  it.each(['este semestre', 'la quincena', '31/02', 'el 31 de febrero', 'en 2024'])('si no la entiende lo dice: «%s»', (t) => expect(f(t)).toMatchObject({ periodo: null, dudosa: true }));
  it('nunca contesta con hoy si no entendió el día', async () => {
    const r = await preguntar(q(['puede_ver_citas', 'puede_eco_agenda']), { texto: 'cuantas citas hay este semestre' });
    expect(r.texto).toContain('No entendí de qué fecha'); expect(m.sel.some((x) => x.includes('agenda.citas'))).toBe(false);
  });
});

describe('permisos', () => {
  it('cada tema pide el permiso de su acción', () => {
    const p = (id: string) => temaPorId.get(id)?.permiso;
    expect(['agenda.cobrar', 'agenda.lista_espera', 'agenda.anular_cobro', 'agenda.corregir_cobro', 'ventas.abrir_caja', 'ventas.cerrar_caja', 'ventas.anular'].map(p)).toEqual(
      ['puede_cambiar_estado', 'puede_crear_citas', 'puede_anular_facturas', 'puede_corregir_cobros', 'puede_crear_facturas', 'puede_crear_facturas', 'puede_anular_facturas']);
    expect(p('agenda.tv')).toEqual(['puede_cambiar_estado', 'puede_configurar_sistema']);
  });
  it('no pone un botón a un módulo que la persona no ve', async () => {
    const t = temaPorId.get('ventas.cifras')!;
    const permisos = [t.permiso, t.cifra].flat() as string[], botones = async (p: string[]) => (await preguntar(q(p), { tema: t.id })).acciones.filter((a) => a.tipo === 'modulo');
    expect(await botones(permisos)).toEqual([]);
    expect(await botones([...permisos, ...([temaPorId.get('modulo.reportes')!.permiso].flat() as string[])])).toHaveLength(1);
  });
  it('sin permiso no consulta la cifra ni cuenta los pasos', async () => {
    const r = await preguntar(q([]), { texto: 'cuantas citas hay hoy' });
    expect(r).toMatchObject({ resultado: 'sin_permiso', pasos: [], acciones: [] });
    expect(m.sel.some((x) => x.includes('agenda.citas'))).toBe(false);
    expect((await preguntar(q(['puede_ver_facturas']), { tema: 'ventas.anular' })).resultado).toBe('sin_permiso');
  });
  it('con permiso contesta la cifra y abre ese día', async () => {
    const r = await preguntar(q(['puede_ver_citas', 'puede_eco_agenda']), { texto: 'cuantas citas hay el 28/12/2026' });
    expect(r.texto).toContain('**4** citas (3 pendientes, 1 cancelada)');
    expect(r.acciones).toEqual([{ tipo: 'ir', ruta: '/agenda?dia=2026-12-28', txt: 'Abrir la Agenda' }]);
  });
  it('no ofrece temas que la persona no puede ver', async () => {
    const r = await preguntar(q(['puede_ver_facturas', 'puede_crear_facturas']), { texto: 'como cobro' });
    expect([...r.opciones, ...r.relacionadas].map((x) => x.id).filter((x) => x.startsWith('agenda.'))).toEqual([]);
    expect((await inicio(q([]), '/')).sugerencias.map((x) => x.id)).toEqual(['general.eco']);
  });
  it('todo tema de un módulo tiene permiso', () => expect(TEMAS.filter((t) => !t.permiso && !t.soloSuper && !['ponche', 'perfil', 'general', 'dashboard'].includes(t.id.split('.')[0]!) && !t.id.startsWith('modulo.') && !(t.id.startsWith('recorrido.') && !temaPorId.get(`modulo.${t.modulo}`)?.permiso)).map((t) => t.id)).toEqual([]));
});

describe('lo que guarda', () => {
  it('de lo contestado solo el tema, nunca el texto', async () => { await preguntar(q([], 'superadmin'), { texto: 'como hago una factura' }); expect(m.ins[0]).toMatchObject({ resultado: 'respuesta', tema: 'ventas.crear', pregunta: null, clave: null }); });
  it('de lo que no supo, la pregunta sin datos personales', async () => {
    await preguntar(q([], 'superadmin'), { texto: 'enviarle a Juana Ficticia al 809-555-0100 o juana@ejemplo.com su plan dental' });
    expect(m.ins[0]!.pregunta).toBe('enviarle a [nombre] al [número] o [correo] su plan dental');
    expect(limpiarPregunta('cédula 001-0000000-1 de Pedro de la Cruz')).toBe('cédula [número] de [nombre]');
  });
  it.each([['la cita de juana perez martinez', 'la cita de [nombre]'], ['JUANA PEREZ no aparece', '[nombre] no aparece'], ['busco a María José Clara Ficticia', 'busco a [nombre]'],
    ['Juana Perez tiene diabetes', '[nombre] tiene diabetes'], ['exp 12345', 'exp [número]'], ['ZUTANITA FICTIZKI no sale', '[nombre] no sale']])('quita los nombres: «%s»', (t, r) => expect(limpiarPregunta(t)).toBe(r));
  it('quita el nombre de un paciente registrado aunque sea raro y vaya en minúscula', () => expect(limpiarPregunta('la cita de zutanita fictizki', new Set(['zutanita']))).toBe('la cita de [nombre]'));
  it('no guarda saludos', async () => { expect((await preguntar(q([], 'superadmin'), { texto: 'hola' })).turno).toBeNull(); expect(m.ins).toHaveLength(0); });
  it('contesta con lo que se le enseñó', async () => {
    const raro = 'donde veo el zafacon verde';
    expect((await preguntar(q([], 'superadmin'), { texto: raro })).resultado).not.toBe('respuesta');
    m.frases = [{ tema: 'agenda.eliminar', frase: raro }]; olvidarFrases();
    expect(await preguntar(q([], 'superadmin'), { texto: '¿Dónde veo el zafacón verde?' })).toMatchObject({ resultado: 'respuesta', titulo: 'Eliminar o recuperar una cita' });
  });
});

describe('la guía está completa', () => {
  it('sin ids repetidos ni enlaces a temas que no existen', () => {
    expect(new Set(TEMAS.map((t) => t.id)).size).toBe(TEMAS.length);
    expect([...TEMAS.flatMap((t) => t.relacionadas ?? []), ...Object.values(SUGERIDOS).flat()].filter((id) => !temaPorId.has(id))).toEqual([]);
  });
  it('todo tema dice algo y no menciona «CRM»', () => { for (const t of TEMAS) { expect(!!t.texto || !!t.dato, t.id).toBe(true); expect(`${t.texto} ${(t.pasos ?? []).join(' ')}`, t.id).not.toMatch(/\bCRM\b/); } });
});

describe('lo que se lee en voz alta (eco-1b)', () => {
  it('la próxima cita nombra a un paciente: se ve, pero no se dice', async () => {
    expect((await preguntar(q(['puede_ver_citas', 'puede_eco_agenda']), { texto: 'quien sigue' })).voz).toBe('La respuesta está en la pantalla.');
    const r = await preguntar(q(['puede_ver_citas', 'puede_eco_agenda']), { texto: 'cuantas citas hay hoy' });
    expect(r.voz).toContain('4');
    expect(r.voz).not.toContain('**');
  });
});
