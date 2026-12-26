#!/usr/bin/env node
/**
 * Datos de muestra FICTICIOS para las capturas de los auditores (docs/auditoria/README.md). Entran por la API, como lo haría
 * una persona, sobre la base de prueba (npm run e2e:base). Nunca se usa contra producción: se niega si la URL no es local.
 *   node tools/auditoria/sembrar-demo.mjs [url=http://localhost:5173]
 */
import { documentoFiscal } from '@ecovita/shared';

const base = process.argv[2] ?? 'http://localhost:5173';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) { console.error('Solo contra un entorno local de prueba.'); process.exit(2); }
const login = await (await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ usuario: process.env.E2E_USUARIO ?? 'e2e', password: process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1' }) })).json();
if (!login.success) { console.error('No entró:', login.error); process.exit(1); }
const H = { 'content-type': 'application/json', authorization: `Bearer ${login.accessToken}` };
const post = async (ruta, data) => { const r = await fetch(`${base}/api/${ruta}`, { method: 'POST', headers: H, body: JSON.stringify(data) }); return [r.status, await r.json()]; };

/** RNC de 9 dígitos con dígito verificador válido, a partir de un número base (ficticios). */
const rnc = (n) => { for (let d = 0; d < 10; d++) { const v = `${n}${d}`; if (documentoFiscal(v).ok) return v; } return ''; };
const NOMBRES = ['Distribuidora Ficticia del Caribe', 'Laboratorio Demo Central', 'Suministros Médicos de Prueba', 'Farmacia Ejemplo Norte',
  'Óptica Ficticia Sur', 'Clínica Demo Este', 'Seguros de Prueba Unidos', 'Imprenta Ficticia Rápida', 'Tecnología Médica Demo',
  'Limpieza Ejemplo Total', 'Consultores Ficticios Asociados', 'Transporte Demo Express'];
let hechos = 0, ya = 0;
for (let i = 0; i < 36; i++) {
  const tipo = ['cliente', 'proveedor', 'ambos'][i % 3], nombre = `${NOMBRES[i % NOMBRES.length]} ${String(i + 1).padStart(2, '0')}`;
  const [st, r] = await post('contactos/guardar', { nombre, tipo, persona: i % 4 ? 'juridica' : 'fisica', rnc: tipo === 'cliente' && i % 2 ? '' : rnc(13000000 + i * 7),
    correo: `contacto${i + 1}@ejemplo.test` });
  if (st === 200) hechos++; else if (r.codigo === 'duplicado') ya++; else console.warn(`· ${nombre}: ${r.error}`);
}
console.log(`✓ ${hechos} contactos ficticios nuevos${ya ? ` (${ya} ya estaban)` : ''}`);

// Citas ficticias de esta semana (Agenda): varias horas, estudios y precios; nombres y teléfonos inventados
const dia = (n) => new Date(Date.now() - 4 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);
const ESTUDIOS = [['Consulta general', 2500], ['Sonografía abdominal', 3500], ['Electrocardiograma', 1800], ['Sonografía morfológica fetal', 4500]];
const PACIENTES = ['Ana Prueba Uno', 'Luis Ficticio Dos', 'María Demo Tres', 'José Ejemplo Cuatro', 'Rosa Inventada Cinco', 'Pedro Muestra Seis'];
let citas = 0;
for (let i = 0; i < 18; i++) {
  const [nombre, ...ap] = PACIENTES[i % PACIENTES.length].split(' '), [estudio, costo] = ESTUDIOS[i % ESTUDIOS.length];
  const [st] = await post('agenda/guardar', { uuid: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, nombre, apellido: `${ap.join(' ')} ${i}`,
    telefono: `809-555-${String(1000 + i).padStart(4, '0')}`, fecha: dia(i % 6), hora: `${String(8 + (i % 9)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
    estudios: [{ estudio, costo }], forzar: true });
  if (st === 200) citas++;
}
console.log(`✓ ${citas} citas ficticias (las repetidas se reconocen por su identificador)`);

// Pacientes ficticios (Parte B de Pacientes, 25-dic-2026): nombres, teléfonos y fechas inventados, sin documento
const NOM = ['Ana', 'Luis', 'María', 'José', 'Rosa', 'Pedro', 'Carmen', 'Juan', 'Lucía', 'Miguel', 'Elena', 'Rafael'];
const APE = ['Prueba', 'Ficticio', 'Demo', 'Ejemplo', 'Inventado', 'Muestra'];
let pacs = 0;
for (let i = 0; i < 24; i++) {
  const [st, r] = await post('pacientes', { nombre: NOM[i % NOM.length], apellido: `${APE[i % APE.length]} ${i + 1}`, sexo: i % 2 ? 'M' : 'F',
    fechaNacimiento: `${1950 + ((i * 7) % 70)}-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 27)).padStart(2, '0')}`,
    telefono: `809-555-${String(2000 + i).padStart(4, '0')}`, email: i % 3 ? `paciente${i + 1}@ejemplo.test` : '',
    seguroMedico: ['', 'ARS Ficticia', 'Seguro Demo'][i % 3], tipoSangre: ['O+', 'A+', 'B-', 'Desconocido'][i % 4] });
  if (st === 200 && r.success !== false && !r.coincidencias) pacs++;
}
console.log(`✓ ${pacs} pacientes ficticios nuevos`);

// Médicos ficticios (Parte B de Médicos, 25-dic-2026): nombres, exequátur y teléfonos inventados, sin cédula
const MED = [['Laura', 'Ficticia Gómez', 'F'], ['Andrés', 'Demo Peña', 'M'], ['Sofía', 'Ejemplo Ruiz', 'F'], ['Daniel', 'Prueba Díaz', 'M'],
  ['Valeria', 'Muestra Castillo', 'F'], ['Héctor', 'Inventado Mora', 'M']];
let meds = 0;
for (const [i, [nombre, apellido, sexo]] of MED.entries()) {
  const [st, r] = await post('medicos', { nombre, apellido, sexo, exequatur: `FIC-${900 + i}`, consultorio: `Consultorio ${i + 1}`,
    telefono: `809-555-${String(3000 + i).padStart(4, '0')}`, email: `medico${i + 1}@ejemplo.test`, subespecialidad: ['Cardiología', 'Pediatría', 'Ginecología'][i % 3] });
  if (st === 200 && r.success) meds++; else if (!/exequ/i.test(r.error ?? '')) console.warn(`· ${nombre}: ${r.error}`);
}
console.log(`✓ ${meds} médicos ficticios nuevos`);
// Historia clínica ficticia (Parte B de Historia clínica, 25-dic-2026): expedientes, consultas cerradas con signos,
// alergias, medicación y vacunas inventadas para medir la lista y el expediente. Se repite sin duplicar (crear_hc reconoce
// el expediente que ya existe y las consultas solo se agregan si el expediente no tiene ninguna).
const get = async (ruta) => (await fetch(`${base}/api/${ruta}`, { headers: H })).json();
const MOTIVOS = [['Control de presión', 'I10', 'Hipertensión esencial (primaria)'], ['Dolor de garganta y fiebre', 'J02.9', 'Faringitis aguda, no especificada'],
  ['Control de azúcar', 'E11.9', 'Diabetes mellitus tipo 2 sin complicaciones'], ['Dolor de cabeza frecuente', 'G43.9', 'Migraña, no especificada']];
let hcs = 0, consultas = 0;
const candidatos = [];
for (const a of ['Prueba', 'Ficticio', 'Demo']) candidatos.push(...((await get(`historia/pacientes?q=${a}`)).rows ?? []).slice(0, 3));
for (const [i, p] of candidatos.slice(0, 8).entries()) {
  const [st, r] = await post('historia/crear_hc', { paciente_id: p.id, tipo_sangre: ['O+', 'A+', 'B-', 'Desconocido'][i % 4], medico_ref_id: 9001,
    contacto_nombre: i % 2 ? 'Contacto Ficticio' : '', contacto_telefono: i % 2 ? '809-555-0000' : '', seguro_medico: i % 3 ? 'ARS Ficticia' : '' });
  if (st !== 200) { console.warn(`· historia de ${p.nombre}: ${r.error}`); continue; }
  hcs++;
  const exp = await get(`historia/expediente?id=${r.id}`);
  if (exp.consultas?.length) continue;
  for (let k = 0; k < 1 + (i % 3); k++) {
    const [motivo, cie, dx] = MOTIVOS[(i + k) % MOTIVOS.length];
    const [sc] = await post('historia/consulta_guardar', { hc_id: r.id, cerrar: 1, fecha_consulta: `${dia(-40 * (k + 1))}T${9 + k}:00`, medico_id: 9001,
      tipo_consulta: k ? 'control' : 'primera', motivo_consulta: motivo, diagnostico_cie10: cie, diagnostico_nombre: dx, tipo_diagnostico: 'definitivo',
      plan_tratamiento: 'Dieta, ejercicio y control en un mes.', proximo_control: dia(10 - 20 * k), examen_sistemas: {}, diagnosticos_otros: [], tratamientos: [],
      signos: { presion_sistolica: 120 + 8 * k + i, presion_diastolica: 80 + 3 * k, frecuencia_cardiaca: 72 + k, peso: 70 + i - k, talla: 165, glucosa: 95 + 15 * k } });
    if (sc === 200) consultas++;
  }
  if (i % 2 === 0) await post('historia/alergia_guardar', { hc_id: r.id, id: '', tipo: 'medicamento', agente: i % 4 ? 'Penicilina' : 'Ibuprofeno', reaccion: 'Urticaria',
    severidad: ['leve', 'moderada', 'severa'][i % 3], fecha_deteccion: '', confirmada: 1, notas: '' });
  if (i % 3 === 0) await post('historia/tratamiento_guardar', { hc_id: r.id, id: '', medicamento: 'Losartán 50 mg', principio_activo: 'Losartán', dosis: '1 tableta',
    via: 'oral', frecuencia: 'cada 24 horas', duracion: 'Indefinido', fecha_inicio: dia(-60), fecha_fin: '', indicaciones: '', medicamento_id: '' });
  if (i % 3 === 1) await post('historia/vacuna_guardar', { hc_id: r.id, id: '', nombre_vacuna: 'Influenza estacional', dosis: 'Anual', fecha_aplicacion: dia(-100),
    proximo_refuerzo: dia(265), lote: 'L-0001', administrada_en: '', notas: '' });
}
console.log(`✓ ${hcs} historias clínicas ficticias y ${consultas} consultas nuevas`);

// Ventas y caja ficticias (Parte B de Ventas, POS y Caja, 25-dic-2026): turno abierto, ventas del POS con varios métodos
// y una cotización. Clientes «Consumidor final» o los contactos ficticios de arriba; montos inventados.
const caja = await get('ventas/caja');
if (!caja.mia) await post('ventas/caja_abrir', { fondo: 2000, caja_chica_id: caja.cajas?.[0]?.id ?? 1 });
const yaVentas = (await get('ventas/lista')).items?.length ?? 0;
let ventas = 0;
if (yaVentas < 6) {
  const SERV = [['Consulta general', 1500], ['Sonografía abdominal', 3500], ['Certificado médico', 500], ['Hemograma completo', 850], ['Electrocardiograma', 2200]];
  for (let i = 0; i < 8; i++) {
    const [d1, p1] = SERV[i % SERV.length], [d2, p2] = SERV[(i + 2) % SERV.length], total = p1 + (i % 2 ? p2 : 0);
    const metodo = ['efectivo', 'tarjeta', 'transferencia', 'efectivo'][i % 4];
    const [st, r] = await post('ventas/pos_vender', { uuid: crypto.randomUUID(), cliente: { tipo: 'final', nombre: 'Consumidor final' },
      lineas: [{ descripcion: d1, cantidad: 1, precio: p1, impuesto_tasa: 0 }, ...(i % 2 ? [{ descripcion: d2, cantidad: 1, precio: p2, impuesto_tasa: 0 }] : [])],
      pagos: [{ metodo, monto: total }] });
    if (st === 200) ventas++; else console.warn(`· venta ${i + 1}: ${r.error}`);
  }
  const [sc, rc] = await post('ventas/guardar', { id: 0, uuid: crypto.randomUUID(), tipo: 'cotizacion', cliente: { tipo: 'final', nombre: 'Consumidor final' },
    fecha: dia(0), vence: dia(15), moneda: 'DOP', notas: 'Cotización ficticia', lineas: [{ descripcion: 'Chequeo ejecutivo', cantidad: 1, precio: 9500, impuesto_tasa: 0 }] });
  if (sc !== 200) console.warn(`· cotización: ${rc.error}`);
}
console.log(`✓ ${ventas} ventas ficticias nuevas`);

// Catálogo ficticio del POS: dos familias (Consultas, Estudios) con unos servicios, si no hay ítems.
let itemsNuevos = 0;
if (!(await get('ventas/pos_catalogo')).items?.length) {
  const CAT = [['Consultas', [['Consulta general', 1500], ['Consulta de seguimiento', 900], ['Certificado médico', 500]]],
    ['Estudios', [['Sonografía abdominal', 3500], ['Electrocardiograma', 2200], ['Hemograma completo', 850], ['Radiografía de tórax', 1800]]]];
  let opc = await get('items/opciones');
  for (const [familia] of CAT) if (!opc.categorias?.some((c) => c.nombre === familia)) await post('items/guardar_categoria', { id: 0, nombre: familia, tipo_item: 'servicio' });
  if (!opc.unidades?.length) await post('items/guardar_unidad', { id: 0, nombre: 'Unidad', abreviatura: 'ud' });
  opc = await get('items/opciones');
  for (const [familia, servicios] of CAT) {
    const categoria_id = opc.categorias.find((c) => c.nombre === familia)?.id, unidad_id = opc.unidades[0]?.id;
    for (const [nombre, precio] of servicios) {
      const [st, r] = await post('items/guardar', { id: 0, nombre, tipo_item: 'servicio', categoria_id, unidad_id, precio, itbis_pct: 0, estatus: 'activo' });
      if (st === 200) itemsNuevos++; else console.warn(`· ítem ${nombre}: ${r.error}`);
    }
  }
}
console.log(`✓ ${itemsNuevos} servicios ficticios nuevos en el catálogo`);

// Finanzas ficticias (Parte B de Contabilidad, Tesorería, Compras y Gasto Express, 25-dic-2026): dos cuentas de banco con
// depósitos, gastos y facturas de proveedor con NCF inventados. Solo si todavía no hay compras.
let fin = 0;
if (!(await get('compras/lista')).items?.length) {
  for (const [nombre, numero] of [['Banco Ficticio Popular', '000111222'], ['Banco Demo de Reservas', '000333444']]) await post('tesoreria/guardar', { tipo: 'banco', nombre, numero, tipo_cuenta: 'corriente', moneda: 'RD$' });
  const origenes = (await get('compras/catalogo')).origenes ?? [], bancos = origenes.filter((o) => o.valor.startsWith('banco:'));
  for (const [k, b] of bancos.entries()) await post('tesoreria/mov', { tipo: 'banco', id: Number(b.valor.split(':')[1]), mov: 'deposito', monto: 250000 - k * 90000, fecha: dia(-20), descripcion: 'Depósito inicial ficticio' });
  const PROV = ['Distribuidora Ficticia del Caribe 02', 'Laboratorio Demo Central 05', 'Suministros Médicos de Prueba 08', 'Limpieza Ejemplo Total 11'];
  for (let i = 0; i < 6; i++) {
    const [sg] = await post('tesoreria/gasto', { fecha: dia(-3 * i), proveedor: PROV[i % 4], rnc: rnc(13000000 + i * 21), ncf: `B01${String(9000100 + i).padStart(8, '0')}`,
      monto: 1200 + i * 850, itbis: Math.round((1200 + i * 850) * 0.18), estado: i % 2 ? 'pagado' : 'pendiente', pago_origen: i % 2 ? bancos[0]?.valor : '', descripcion: `Gasto ficticio ${i + 1}` });
    const [sc, rc] = await post('compras/guardar', { fecha: dia(-4 * i), vence: dia(30 - 9 * i), proveedor: PROV[(i + 1) % 4], rnc: rnc(13000000 + (i + 1) * 21),
      ncf: `B01${String(9000200 + i).padStart(8, '0')}`, servicios: i % 2 ? 0 : 8000 + i * 1500, bienes: i % 2 ? 12000 + i * 700 : 0, itbis: 1440 + i * 200, tipo_bienes: i % 2 ? '09' : '02', notas: 'Compra ficticia' });
    if (sg === 200) fin++; if (sc === 200) fin++; else console.warn(`· compra ${i + 1}: ${rc.error}`);
  }
}
console.log(`✓ ${fin} gastos y compras ficticios nuevos`);

// Inventario médico (Parte B, 25-dic): catálogo sugerido de tres categorías, entradas con lote y vencimiento, salidas y un
// artículo agotado, para ver existencias, cobertura, vencimientos y movimientos. Cantidades inventadas.
let inv = 0;
if (!(await get('inventario/movimientos')).total) {
  await post('inventario/cargar_catalogo', { categorias: ['Contraste', 'Material Gastable', 'Limpieza y desinfección'] });
  const arts = (await get('inventario/listar?orden=nombre')).items ?? [];
  const ent = arts.slice(0, 12).map((a, k) => ({ articulo_id: a.id, cantidad: k % 4 === 0 ? 2 : 15 + k * 3, costo_unitario: a.costo_unitario || 100,
    lote: `L-${2600 + k}`, vencimiento: k % 3 === 0 ? dia(20 + k * 4) : dia(300 + k * 10) }));
  const [se] = await post('inventario/registrar', { doc: { tipo: 'entrada', subtipo: 'compra', proveedor: 'Distribuidora Ficticia del Caribe 02', referencia: 'FAC-0001' }, lineas: ent });
  if (se === 200) inv++;
  const [ss] = await post('inventario/registrar', { doc: { tipo: 'salida', subtipo: 'consumo', area_destino: arts[1]?.area || 'Tomografía', receptor_nombre: 'Técnica de prueba' },
    lineas: arts.slice(1, 6).map((a) => ({ articulo_id: a.id, cantidad: 1 })) });
  if (ss === 200) inv++;
}
console.log(`✓ ${inv} comprobantes de inventario ficticios`);

// Recetas y Órdenes (Parte B de Documentos clínicos, 26-dic): recetas con medicamentos inventados, órdenes de imagen y
// laboratorio y un referimiento, de varios días, para medir el pulso, la lista y el expediente. Solo si no hay ninguno.
let docs = 0;
if (!(await get('docmed/documentos?ambito=recetas')).total) {
  const opd = await get('docmed/opciones'), medId = opd.medicos?.[0]?.id, pacs = candidatos.slice(0, 6);
  const MEDS = [['Amoxicilina', '500 mg', 'cápsula', '1 cápsula', 'cada 8 horas', '7 días'], ['Losartán', '50 mg', 'tableta', '1 tableta', 'cada 24 horas', '30 días'],
    ['Paracetamol', '500 mg', 'tableta', '1 tableta', 'cada 6 horas si hay dolor', '5 días']];
  const ORD = [['imagen', 'Sonografía abdominal completa. Ayuno de 8 horas.'], ['laboratorio', 'Hemograma completo, glucosa en ayunas y perfil lipídico.'],
    ['interconsulta', 'Referimiento a cardiología para evaluación de presión arterial.']];
  for (const [k, p] of pacs.entries()) {
    if (!medId) break;
    const [m1, c1, f1, d1, fr1, du1] = MEDS[k % MEDS.length];
    const [s1] = await post('docmed/emitir', { paciente_id: p.id, medico_id: medId, fecha_emision: dia(-3 * k), diagnostico: MOTIVOS[k % MOTIVOS.length][2],
      medicamentos: [{ nombre_medicamento: m1, concentracion: c1, forma_farmaceutica: f1, dosis: d1, frecuencia: fr1, duracion: du1, cantidad_total: '1 caja' }],
      docs: k % 2 ? [{ tipo: 'reposo', cuerpo: 'Reposo relativo por tres días.' }] : [] });
    if (s1 === 200) docs++;
    const [t, cuerpo] = ORD[k % ORD.length];
    const [s2] = await post('docmed/emitir', { paciente_id: p.id, medico_id: medId, fecha_emision: dia(-5 * k - 1), docs: [{ tipo: t, cuerpo }] });
    if (s2 === 200) docs++;
  }
}
console.log(`✓ ${docs} recetas y órdenes ficticias`);

// Certificados (Parte B de Documentos clínicos, 26-dic): de varios tipos y días, uno para apostillar con destino, para
// medir el pulso, la lista y el detalle. Solo si no hay ninguno.
let certs = 0;
if (!(await get('certificados/lista?page=1')).total) {
  const opc = await get('certificados/opciones'), medC = opc.medicos?.[0]?.id;
  const TIPOS_C = [['escolar', 'Ha sido evaluado y se encuentra en condiciones de asistir a clases.'], ['laboral', 'Se encuentra apto para desempeñar sus labores habituales.'],
    ['viaje', 'Se encuentra en buen estado de salud y apto para viajar.'], ['buena_salud', 'Goza de buena salud física al momento de la evaluación.']];
  for (const [k, p] of candidatos.slice(0, 6).entries()) {
    if (!medC) break;
    const [tipo, texto] = TIPOS_C[k % TIPOS_C.length];
    const [s, r] = await post('certificados/crear', { paciente_id: p.id, tipo_certificado: tipo, medico_ref_id: medC, idioma_certificado: 'es', texto_personalizado: texto,
      sv_ta_sistolica: 118, sv_ta_diastolica: 76, sv_fc: 72, ...(tipo === 'viaje' && { destino_pais: 'España', apostillar: true }) });
    if (s !== 200) continue;
    if (k < 5 && r.cert_id) await post('certificados/emitir', { cert_id: r.cert_id });
    certs++;
  }
}
console.log(`✓ ${certs} certificados ficticios`);

// Médico-legales (Parte B de Documentos clínicos, 26-dic): documentos «por firmar» de varias plantillas para medir el
// pulso, la lista y el panel. Solo si no hay ninguno.
let dls = 0;
if (!(await get('medico-legales/lista?per=10')).total) {
  let opl = await get('medico-legales/opciones');
  if (!opl.plantillas?.length) {
    for (const [n, slug] of [['Consentimiento informado', 'consentimiento-demo'], ['Autorización de procedimiento', 'autorizacion-demo']])
      await post('medico-legales/guardar_plantilla', { nombre: n, slug, descripcion: 'Plantilla ficticia de demostración.', palabras_clave: 'sonografia',
        contenido_html: '<p>Yo, {{paciente_nombre}}, autorizo el procedimiento indicado después de recibir la explicación del médico.</p>' });
    opl = await get('medico-legales/opciones');
  }
  const tpls = opl.plantillas ?? [], medL = opl.medicos?.[0]?.id ?? '';
  for (const [k, p] of candidatos.slice(0, 5).entries()) {
    const t = tpls[k % Math.max(1, tpls.length)];
    if (!t) break;
    const [s] = await post('medico-legales/crear_pendiente', { patient_id: p.id, template_id: t.id, procedimiento: k % 2 ? 'Sonografía abdominal' : '', medico_id: medL });
    if (s === 200) dls++;
  }
}
console.log(`✓ ${dls} documentos médico-legales ficticios`);
