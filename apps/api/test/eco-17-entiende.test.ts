import { describe, expect, it, vi } from 'vitest';
import { CLAVES_RECORRIDO, PANTALLAS_RECORRIDO, PASOS_RECORRIDO, introRecorrido, type ClaveRecorrido } from '@ecovita/shared';
import type { Quien } from '../src/modulos/agenda/comun';

/** eco-17 (Carlos, 28-dic-2026: «que sepa diferenciar lo que se le pregunta») · Preguntas reales de una clínica y el tema que las contesta. */
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => ({ id: 1 })), sel: vi.fn(async () => []), ej: vi.fn(async () => 1), num: vi.fn(async () => 0), tx: vi.fn() }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (_k: string, d: number) => d), cfgTexto: vi.fn(async () => ''), cfg: vi.fn(async () => ''), cfgBool: vi.fn(async () => true) }));
vi.mock('../src/modulos/eco/semana', () => ({ semana: async () => 'dato' }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn(async () => k)])));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
const { TEMAS, temaPorId } = await import('../src/modulos/eco/guia');
const { decidir, indexar, leer, puntuar } = await import('../src/modulos/eco/motor');
const { preguntar } = await import('../src/modulos/eco/responder');
const { preguntas } = await import('../src/modulos/eco/catalogo');
const ix = indexar(TEMAS);
const da = (q: string) => { const d = decidir(puntuar(leer(q, ix, '2026-12-28'), ix)); return d.tipo === 'respuesta' ? d.tema.id : d.tipo; };
const q = (permisos: string[], rol = 'usuario') => ({ uid: 7, claims: { sub: '7', rol, permisos } }) as unknown as Quien;

const REALES: Record<string, string[]> = {
  'pacs.informe': ['cómo se hace un informe médico', 'cómo se hace un reporte médico', 'quiero hacer un reporte médico', 'donde hago el informe de un paciente', 'hacer un reporte de sonografía', 'como hago el reporte de una sonografia', 'reporte de imagen', 'redactar un reporte de rayos x'],
  'pacs.crear': ['como hago una sonografia', 'como hago una ecografia', 'como registro una radiografia', 'como hago una tomografia', 'como hago una resonancia', 'como hago un doppler', 'como subo un estudio', 'donde subo los rayos x', 'crear un estudio'],
  'pacs.resultados': ['donde veo el resultado de una sonografia', 'donde estan los resultados de un paciente', 'ver los estudios de un paciente'],
  'pacs.enviar': ['entregar resultados', 'mandar el informe al paciente', 'imprimir el informe'],
  'pacs.visor': ['medir en una imagen', 'hacer zoom a la imagen', 'ver las imagenes de un estudio'],
  'pacs.mapa': ['mapa vascular'],
  'laboratorio.resultados': ['resultados de laboratorio', 'donde pongo los analisis'],
  'ordenes.crear': ['mandar a hacer analisis', 'pedir una sonografia', 'ordenar un laboratorio'],
  'reportes.ver': ['reporte de ventas', 'reporte financiero', 'reporte de ingresos', 'como saco un reporte', 'reporte del mes', 'reporte de citas'],
  'reporte_salud.emitir': ['reporte de salud ocupacional'],
  'evaluacion.crear': ['informe de evaluacion medica', 'reporte medico ocupacional', 'hacer una evaluacion medica'],
  'certificados.crear': ['certificado medico', 'constancia medica', 'certificado de buena salud', 'justificante para el trabajo'],
  'consultorio.documentos': ['licencia medica'],
  'recetas.crear': ['como hago una receta', 'recetar una medicina', 'indicarle un medicamento a un paciente'],
  'recetas.enviar': ['mandar la receta por whatsapp'],
  'ordenes.referir': ['referir a un especialista', 'hacer un referimiento'],
  'agenda.crear': ['como pongo una cita', 'agendar un paciente', 'separar un turno'],
  'agenda.mover': ['cambiar la fecha de una cita'],
  'agenda.cancelar': ['quitar una cita'],
  'agenda.llegada': ['el paciente ya esta aqui'],
  'agenda.tv': ['llamar al siguiente paciente'],
  'agenda.dato_citas': ['que citas hay hoy'],
  'agenda.dato_proxima': ['quien es el proximo paciente'],
  'agenda.hueco': ['hay espacio mañana'],
  'ventas.crear': ['como facturo', 'hacer una factura con comprobante', 'factura para una empresa con rnc'],
  'ventas.descuento': ['hacer un descuento en una factura', 'ponerle descuento al paciente'],
  'ventas.cobrar': ['cobrar con tarjeta', 'pagar por transferencia', 'cobrar una parte y el resto despues', 'hacer un abono', 'el paciente dejo un avance'],
  'ventas.nota_credito': ['devolverle el dinero a un paciente'],
  'ventas.anular': ['borrar una factura'],
  'ventas.cerrar_caja': ['cuadrar la caja'],
  'ventas.abrir_caja': ['como abro caja'],
  'ventas.enviar': ['imprimir una factura'],
  'ventas.cifras': ['cuanto vendi hoy'],
  'ventas.por_cobrar': ['quien me debe'],
  'ventas.cobrado': ['cuanto he cobrado'],
  'pacientes.crear': ['como registro un paciente', 'que hago con un paciente nuevo'],
  'pacientes.buscar': ['buscar a un paciente'],
  'pacientes.editar': ['cambiar el telefono de un paciente'],
  'pacientes.eliminar': ['borrar un paciente'],
  'historia.buscar': ['historia clinica de un paciente'],
  'pacientes.expediente': ['donde veo el historial del paciente'],
  'consultorio.atender': ['como hago una consulta', 'atender un paciente'],
  'historia.consulta': ['donde pongo el diagnostico', 'como hago un diagnostico', 'signos vitales'],
  'notas.crear': ['nota de evolucion'],
  'medicos.crear': ['como agrego un doctor'],
  'medicos.horario': ['cambiar el horario de un medico'],
  'medicos.firma': ['subir la firma del doctor'],
  'usuarios.crear': ['crear un usuario'],
  'usuarios.permisos': ['darle permiso a alguien'],
  'general.olvide': ['no puedo entrar'],
  'general.clave': ['cambiar mi contraseña'],
  'general.tema': ['modo oscuro', 'cambiar los colores'],
  'cfg.logo': ['cambiar el logo'],
  'cfg.datos': ['cambiar el nombre de la clinica', 'direccion de la clinica'],
  'general.canales': ['donde configuro el whatsapp'],
  'cfg.bitacora': ['quien borro esa cita'],
  'basedatos.respaldo': ['hacer un respaldo', 'copia de seguridad', 'restaurar la base de datos'],
  'cfg.sucursal': ['agregar una sucursal', 'tengo dos sucursales'],
  'dashboard.privado': ['ocultar los montos', 'que no vean los numeros'],
  'dashboard.ver': ['como leo el panel', 'que significa el dashboard'],
  'general.notificaciones': ['ver las notificaciones', 'donde estan mis avisos'],
  'items.crear': ['crear un servicio'],
  'items.precio': ['cambiar un precio'],
  'items.ver_precio': ['cuanto cuesta una sonografia'],
  'inventario.entrada': ['entrada de mercancia'],
  'inventario.reponer': ['que se esta acabando'],
  'gasto.registrar': ['registrar un gasto'],
  'compras.pagar': ['pagar una factura de un suplidor'],
  'nomina.calcular': ['hacer la nomina', 'pagar la quincena'],
  'nomina.empleado': ['agregar un empleado'],
  'nomina.ausencia': ['dar vacaciones'],
  'ponche.marcar': ['ponchar'],
  'conversaciones.contestar': ['contestar un whatsapp'],
  'conversaciones.escribir': ['mandarle un mensaje a un paciente'],
  'tareas.crear': ['hacer una tarea'],
  'tareas.ver': ['mis pendientes'],
  'finanzas.ganancia': ['cuanto gane este mes'],
  'finanzas.gastos': ['cuanto gastamos'],
  'finanzas.disponible': ['cuanto hay en el banco'],
  'finanzas.itbis': ['cuanto itbis tengo que pagar'],
  'finanzas.606': ['sacar el 606'],
  'finanzas.608': ['sacar el 607'],
  'ecf.enviar': ['factura electronica'],
  'ecf.rechazada': ['la dgii rechazo una factura'],
  'legales.crear': ['consentimiento informado', 'firmar un documento'],
  'pacs.portal': ['que el paciente vea sus resultados en linea', 'portal del paciente'],
  'general.preguntas': ['que puedo preguntarte', 'que preguntas te puedo hacer', 'ver todas las preguntas', 'lista de preguntas'],
  'general.eco': ['ayuda', 'que puedes hacer'],
  'mis_honorarios.ver': ['donde veo mis honorarios'],
  'cfg.reserva': ['reservar en linea', 'los pacientes pueden sacar cita por internet'],
  'ars.reclamar': ['reclamar a una ars', 'el paciente tiene seguro como lo cobro'],
  'ventas.cotizacion': ['hacer una cotizacion'],
  'ventas.pos': ['vender un producto'],
  'pacientes.carnet': ['imprimir el carnet'],
  'pacientes.exportar': ['exportar pacientes a excel'],
  'agenda.buscar': ['ver una cita'],
  'pacs.plantillas': ['plantilla de informe'],
  'pacs.corregir': ['corregir un informe'],
};
describe('entiende lo que se le pregunta', () => {
  it.each(Object.entries(REALES))('%s', (tema, l) => expect(l.map((x) => `${x} → ${da(x)}`)).toEqual(l.map((x) => `${x} → ${tema}`)));
  it('un informe médico se hace en PACS, con Nuevo estudio', async () => {
    for (const texto of ['como se hace un reporte medico', 'cómo se hace un informe médico']) {
      const r = await preguntar(q([], 'superadmin'), { texto });
      expect(r.texto).toContain('PACS');
      expect(r.pasos[0]).toContain('**Nuevo estudio**');
      expect(r.acciones[0]).toEqual({ tipo: 'ir', ruta: '/pacs/nuevo', txt: 'Nuevo estudio' });
      expect(r.acciones.at(-1)).toEqual({ tipo: 'recorrido', clave: 'estudio_nuevo', txt: 'Enséñame cómo' });
    }
  });
  it('un reporte de otra cosa no es el informe médico', () => { expect(da('reporte de ventas')).toBe('reportes.ver'); expect(da('reporte medico ocupacional')).toBe('evaluacion.crear'); });
});

describe('la lista de preguntas', () => {
  it('trae solo lo que su usuario puede ver, sin repetir y sin los temas automáticos', async () => {
    const todo = await preguntas(q([], 'superadmin')), poco = await preguntas(q(['puede_ver_citas']));
    const ids = todo.grupos.flatMap((g) => g.preguntas.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(todo.total).toBe(ids.length);
    expect(ids.filter((x) => /^(modulo|recorrido)\./.test(x))).toEqual([]);
    expect(todo.grupos.map((g) => g.titulo)).not.toContain('Otros');
    expect(poco.grupos.map((g) => g.modulo)).toContain('agenda');
    for (const m of ['facturacion', 'pacs', 'basedatos', 'contabilidad']) expect(poco.grupos.map((g) => g.modulo)).not.toContain(m);
  });
  it('se llega a ella preguntando', async () => expect((await preguntar(q([]), { texto: 'que te puedo preguntar' })).acciones).toEqual([{ tipo: 'preguntas', txt: 'Ver todas las preguntas' }]));
});

describe('los recorridos de una pantalla', () => {
  it('cada uno tiene presentación, partes y un tema con su permiso', () => {
    for (const k of CLAVES_RECORRIDO) { expect(introRecorrido(k), k).toBeTruthy(); expect(PASOS_RECORRIDO[k].length, k).toBeGreaterThan(1); expect(new Set(PASOS_RECORRIDO[k].map((p) => p[1])).size, k).toBe(PASOS_RECORRIDO[k].length); }
    for (const [k, p] of Object.entries(PANTALLAS_RECORRIDO)) { const t = temaPorId.get(`recorrido.${k as ClaveRecorrido}`)!; expect([t.permiso ?? null, !!t.soloSuper]).toEqual([p.permiso, !!p.soloSuper]); }
  });
  it('no se ofrece a quien no puede abrir la pantalla', async () => {
    const r = await preguntar(q(['puede_ver_pacs', 'puede_informar_pacs']), { tema: 'pacs.informe' });
    expect(r.acciones.map((a) => a.txt)).toEqual(['Abrir PACS']);
  });
});

describe('abrir un módulo o hacer algo en él', () => {
  it('quien solo puede ver recibe el módulo, nunca un «no tienes permiso»', async () => {
    for (const [permiso, texto, titulo] of [['puede_ver_facturas', 'donde esta las ventas', 'Ventas y facturación'], ['puede_ver_nomina', 'entrar a Nómina', 'Nómina'], ['puede_ver_facturas', 'ventas', 'Ventas y facturación']] as const) {
      const r = await preguntar(q([permiso]), { texto });
      expect(r.resultado, texto).not.toBe('sin_permiso');
      if (r.resultado === 'respuesta') expect(r.titulo, texto).toBe(titulo);
    }
  });
  it('quien puede todo y pide entrar, entra', async () => {
    const r = await preguntar(q([], 'superadmin'), { texto: 'entrar a Nómina' });
    expect([r.resultado, r.titulo]).toEqual(['respuesta', 'Nómina']);
  });
});
