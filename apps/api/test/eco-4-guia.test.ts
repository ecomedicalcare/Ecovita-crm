/**
 * eco-4 · La guía de los demás módulos: frases que NO están en la guía, los permisos de cada pantalla y que cada botón que
 * Eco nombra exista de verdad en la web.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MODULOS_MENU_ECOGNIA } from '@ecovita/shared';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => ({ id: 1 })), sel: vi.fn(async () => []), ej: vi.fn(async () => 1), num: vi.fn(async () => 0), tx: vi.fn() }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (_k: string, d: number) => d), cfgTexto: vi.fn(async () => ''), cfg: vi.fn(async () => ''), cfgBool: vi.fn(async () => true) }));
vi.mock('../src/modulos/eco/semana', () => ({ semana: async () => 'dato' }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn(async () => k)])));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));

const { preguntar, inicio } = await import('../src/modulos/eco/responder');
const { TEMAS, CON_GUIA, SUGERIDOS, moduloDePagina } = await import('../src/modulos/eco/guia');
const { decidir, indexar, leer, puntuar } = await import('../src/modulos/eco/motor');

const ix = indexar(TEMAS);
const responde = (t: string, pagina = '') => { const d = decidir(puntuar(leer(t, ix, '2026-12-25'), ix, moduloDePagina(pagina))); return d.tipo === 'respuesta' ? d.tema.id : d.tipo === 'opciones' ? d.temas.map((x) => x.id) : null; };
const q = (permisos: string[], rol = 'usuario') => ({ uid: 7, claims: { rol, permisos } }) as never;

describe('eco-4 · entiende las preguntas de cada módulo', () => {
  it.each([
    // Consulta y documentos
    ['como empiezo a atender a un paciente', 'consultorio.atender'], ['necesito darle una licencia medica al paciente', 'consultorio.documentos'], ['deje una consulta a medias', 'consultorio.borrador'],
    ['como termino la consulta', 'consultorio.finalizar'], ['el paciente es alergico a la penicilina donde lo pongo', 'historia.alergia'], ['donde anoto las vacunas', 'historia.vacuna'],
    ['quiero imprimir el expediente clinico', 'historia.pdf'], ['como hago una nota de evolucion', 'notas.crear'], ['como hago una receta', 'recetas.crear'], ['quiero recetarle un medicamento a alguien', 'recetas.crear'],
    ['mandarle la receta al paciente por wasap', 'recetas.enviar'], ['repetir la receta del mes pasado', 'recetas.repetir'], ['me equivoque en la receta', 'recetas.anular'], ['como indico unos laboratorios', 'ordenes.crear'],
    ['hacer referimiento a cardiologo', 'ordenes.referir'], ['necesito un certificado medico para un paciente', 'certificados.crear'], ['el certificado se vencio como lo renuevo', 'certificados.renovar'], ['certificado en ingles para un viaje', 'certificados.idioma'],
    ['el paciente tiene que firmar un consentimiento', 'legales.crear'], ['que consentimientos faltan por firmar', 'legales.pendientes'], ['cambiar el membrete de los documentos', 'plantillas.hoja'], ['falta un medicamento en el vademecum', 'vademecum.crear'],
    // Imágenes y salud ocupacional
    ['como subo las imagenes de una sonografia', 'pacs.crear'], ['como escribo el informe de una sonografia', 'pacs.informe'], ['que estudios estan sin informe', 'pacs.pendientes'], ['como hago un collage con las imagenes', 'pacs.collage'],
    ['no me salen las imagenes del ecografo', 'pacs.sin_asignar'], ['corregir un informe que ya firme', 'pacs.corregir'], ['hacer una evaluacion preempleo', 'evaluacion.crear'], ['certificado de aptitud del empleado', 'evaluacion.aptitud'],
    ['cuales evaluaciones estan por vencer', 'evaluacion.vencer'], ['como agendo una jornada para una empresa', 'empresas.jornada'], ['importar los empleados de una empresa', 'empresas.empleados'], ['como saco el reporte de salud de una empresa', 'reporte_salud.emitir'],
    // Catálogos
    ['como le cambio el precio a una sonografia', 'items.precio'], ['subirle el precio a todos los estudios', 'items.masivos'], ['cuanto cuesta una mamografia', 'items.ver_precio'], ['agregar un servicio nuevo', 'items.crear'],
    ['llego mercancia nueva al almacen', 'inventario.entrada'], ['que insumos se estan acabando', 'inventario.reponer'], ['hay que contar el inventario', 'inventario.conteo'], ['hacer una orden de compra al suplidor', 'inventario.orden'],
    ['pasar insumos de un almacen a otro', 'inventario.transferir'], ['como le reclamo a la ars', 'ars.reclamar'], ['la ars ya pago el lote', 'ars.pago'], ['cuanto nos deben los seguros', 'ars.deuda'], ['agregar un suplidor nuevo', 'contactos.crear'], ['sacar el estado de cuenta de un cliente', 'contactos.estado'],
    // Dinero
    ['como hago un asiento contable', 'contab.asiento'], ['donde veo el balance general', 'contab.reportes'], ['cerrar el mes en contabilidad', 'contab.periodo'], ['agregar una cuenta al catalogo contable', 'contab.cuentas'], ['conciliar la cuenta del banco', 'tesoreria.conciliar'],
    ['deposite el efectivo en el banco', 'tesoreria.transferir'], ['cual es la tasa del dolar', 'tesoreria.tasa'], ['registrar factura de un suplidor', 'compras.registrar'], ['pagarle a un suplidor', 'compras.pagar'], ['tomarle foto a una factura de gasto', 'gasto.registrar'],
    ['quiero sacar un reporte de citas', 'reportes.ver'], ['cual es el estudio mas pedido', 'reportes.estudios'], ['cuanto produjo cada doctor', 'reportes.produccion'],
    // Equipo
    ['como hago la nomina', 'nomina.calcular'], ['un empleado pidio vacaciones', 'nomina.ausencia'], ['ponerle horas extras a un empleado', 'nomina.novedad'], ['prestarle dinero a un empleado', 'nomina.prestamo'], ['un empleado renuncio que hago', 'nomina.salida'],
    ['quien llego tarde hoy', 'nomina.asistencia'], ['como poncho la entrada', 'ponche.marcar'], ['se me olvido ponchar', 'ponche.marcar'], ['cuanto me toca de honorarios este mes', 'mis_honorarios.ver'], ['cambiar el horario del doctor', 'medicos.horario'], ['mi firma no sale en la receta', 'medicos.firma'],
    ['asignarle una tarea a otra persona', 'tareas.crear'], ['que tareas tengo pendientes', 'tareas.ver'], ['ya hice la tarea como la marco', 'tareas.hecha'],
    // Sistema
    ['crear usuario para la recepcionista', 'usuarios.crear'], ['quitarle un permiso a un usuario', 'usuarios.permisos'], ['a un usuario se le olvido la clave', 'usuarios.clave'], ['un empleado se fue quitarle el acceso', 'usuarios.baja'], ['cambiar mi foto de perfil', 'perfil.datos'],
    ['entrar con huella', 'perfil.llave'], ['como cambio el logo de la clinica', 'cfg.logo'], ['agregar un dia feriado', 'cfg.horario'], ['quien borro una factura', 'cfg.bitacora'], ['que los pacientes reserven en linea', 'cfg.reserva'],
    ['como nos fue en la semana', 'finanzas.semana'], ['no quiero que eco me avise mas', 'general.avisos_eco'], ['cuanto facture esta semana', 'ventas.cifras'],
    // Dichas de otra manera
    ['el doctor no va a venir manana', 'medicos.horario'], ['donde veo las sonografias de hoy', 'pacs.pendientes'], ['la aseguradora rechazo un reclamo', 'ars.pago'], ['poner servicios en excel', 'items.masivos'],
    ['un empleado falto hoy', 'nomina.asistencia'], ['quien puede ver las finanzas', 'usuarios.cifras'], ['marcar mi salida', 'ponche.marcar'], ['cambiar el rnc de la clinica', 'cfg.datos'], ['en cuanto esta el dolar', 'tesoreria.tasa'],
  ])('«%s»', (t, id) => expect(responde(t)).toBe(id));

  it.each(['traduce hola al ingles', 'quien es messi', 'como esta el clima', 'cuentame un chiste', 'cual es la capital de francia'])('«%s» no recibe una respuesta inventada', (t) => expect(responde(t)).not.toBeTypeOf('string'));

  it('una palabra del menú sigue llevando a su módulo', () => {
    const mal = MODULOS_MENU_ECOGNIA.filter((m) => !m.oculto && !m.soon && m.u && CON_GUIA.has(m.k)).filter((m) => responde(m.l) === null).map((m) => m.l);
    expect(mal).toEqual([]);
  });
});

describe('eco-4 · permisos', () => {
  it('crear usuarios, médicos y empresas solo se le explica al superadministrador, como en su pantalla', async () => {
    for (const tema of ['usuarios.crear', 'medicos.crear', 'empresas.crear', 'cfg.seguridad', 'cfg.eco']) {
      expect((await preguntar(q(['puede_gestionar_usuarios', 'puede_crear_medicos', 'puede_ver_empresas', 'puede_configurar_sistema']), { tema })).resultado, tema).toBe('sin_permiso');
      expect((await preguntar(q([], 'superadmin'), { tema })).resultado, tema).toBe('respuesta');
    }
  });
  it('cada quien cambia su perfil y poncha sin permiso especial', async () => { for (const tema of ['perfil.datos', 'perfil.sesiones', 'ponche.marcar']) expect((await preguntar(q([]), { tema })).resultado).toBe('respuesta'); });
  it('en cada módulo con guía ofrece preguntas suyas', async () => {
    expect(Object.keys(SUGERIDOS).filter((k) => k !== 'general' && !MODULOS_MENU_ECOGNIA.some((m) => m.k === k))).toEqual([]);
    expect((await inicio(q([], 'superadmin'), '/inventario')).sugerencias.map((x) => x.id)).toEqual(SUGERIDOS.inventario);
  });
});

describe('eco-4 · las cifras del negocio (Carlos, 25-dic-2026)', () => {
  const DINERO = ['ventas.cifras', 'ventas.cobrado', 'ventas.por_cobrar', 'finanzas.ganancia', 'finanzas.gastos', 'finanzas.por_pagar', 'finanzas.disponible', 'finanzas.itbis'];
  const MODULOS = ['puede_ver_facturas', 'puede_crear_facturas', 'puede_ver_contabilidad', 'puede_ver_reportes', 'puede_ver_citas'];
  it.each(['quien me debe', 'cuanto facture este mes', 'cuanto se cobro hoy', 'cuanto dinero hay en el banco', 'cuanto gane este mes'])('«%s»: con el módulo pero sin el permiso de Eco, no', async (texto) => {
    const r = await preguntar(q(MODULOS), { texto });
    expect(r).toMatchObject({ resultado: 'sin_permiso', pasos: [], acciones: [], opciones: [], relacionadas: [] });
    expect(`${r.texto} ${r.voz}`).not.toMatch(/\d|RD\$/);
    expect((await preguntar(q([...MODULOS, 'puede_eco_finanzas']), { texto })).resultado).toBe('respuesta');
  });
  it('ninguna se da con un solo permiso, ni se ofrece', async () => {
    for (const tema of DINERO) {
      expect((await preguntar(q(MODULOS), { tema })).resultado, tema).toBe('sin_permiso');
      expect((await preguntar(q(['puede_eco_finanzas']), { tema })).resultado, tema).toBe('sin_permiso');
    }
    const ofrecidas = (await Promise.all(['/ventas', '/tesoreria', '/contabilidad', '/reportes', '/'].map((p) => inicio(q(MODULOS), p)))).flatMap((r) => r.sugerencias.map((x) => x.id));
    expect(ofrecidas.filter((x) => DINERO.includes(x))).toEqual([]);
  });
  it('toda cifra nueva de dinero queda protegida', () => {
    const libres = TEMAS.filter((t) => t.dato && !t.cifra).map((t) => t.id).sort();
    // Conteos de trabajo, sin dinero: con el permiso de su módulo basta
    expect(libres).toEqual(['ecf.estado', 'finanzas.secuencias', 'pacientes.dato_nuevos', 'pacientes.dato_total']);
  });
  it('Recepción no las trae de fábrica; el administrador sí', async () => {
    const { plantillaBase } = await import('../src/modulos/usuarios/permisos');
    expect([plantillaBase('usuario').puede_eco_finanzas, plantillaBase('visor').puede_eco_finanzas, plantillaBase('admin').puede_eco_finanzas]).toEqual([0, 0, 1]);
  });
});

describe('eco-4 · la guía dice lo que la pantalla dice', () => {
  const raiz = resolve(__dirname, '../../..');
  const leerTodo = (d: string): string => readdirSync(d, { withFileTypes: true }).map((e) => (e.isDirectory() ? (e.name === 'eco' ? '' : leerTodo(join(d, e.name))) : /\.tsx?$/.test(e.name) ? readFileSync(join(d, e.name), 'utf8') : '')).join('\n');
  const web = leerTodo(join(raiz, 'apps/web/src')) + leerTodo(join(raiz, 'packages/shared/src'));
  it('todo lo que va en negrita es un texto de la aplicación', () => {
    const propios = new Set(['Ctrl + K', '⋯', '/', 'E', 'G', 'A', 'P']);
    const mal = TEMAS.filter((t) => !/^(modulo|recorrido|general|agenda)\./.test(t.id)).flatMap((t) => [...`${t.texto} ${(t.pasos ?? []).join(' ')}`.matchAll(/\*\*([^*]+)\*\*/g)]
      .flatMap((x) => x[1]!.split(' › ')).filter((b) => !propios.has(b) && !web.includes(b)).map((b) => `${t.id}: ${b}`));
    expect(mal).toEqual([]);
  });
  it('cada sección de Configuraciones y pestaña que abre existe', () => {
    const rutas = [...new Set(TEMAS.flatMap((t) => (t.acciones ?? []).flatMap((a) => (a.tipo === 'ir' ? [a.ruta] : []))))];
    const mal = rutas.filter((r) => { const [, v] = r.match(/[?&](?:s|tab|pestana)=([a-z0-9_]+)/) ?? []; return v && !web.includes(`'${v}'`); });
    expect(mal).toEqual([]);
  });
});
