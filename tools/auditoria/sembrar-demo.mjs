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
