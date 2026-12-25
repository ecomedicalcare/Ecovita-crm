import { archivoBanco, type FilaBanco, type FormatoBanco } from '@ecovita/shared';

/** Dos empleados ficticios para la vista previa del archivo: nunca datos reales en pantalla de configuración. */
const MUESTRA: FilaBanco[] = [
  { documento: '001-0000001-1', nombre: 'José Peña Ejemplo', cuenta: '1234567890', tipoCuenta: 'ahorro', monto: 18200, correo: 'jose@ejemplo.test', codigo: 'E-001' },
  { documento: '001-0000002-2', nombre: 'Ana Prueba Ficticia', cuenta: '9876543210', tipoCuenta: 'corriente', monto: 21540.75, correo: '', codigo: 'E-002' },
];
const HOY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' });

/** Cómo saldría el archivo con ese formato (los espacios del ancho fijo se ven como «·»). */
export function vistaPrevia(f: FormatoBanco): string {
  const t = archivoBanco(f, MUESTRA, { fecha: HOY, referencia: 'Nomina 2026-12-01', rnc: '101000001', empresa: 'Clinica Ejemplo' });
  return t.replace(/\r\n$/, '').split('\r\n').map((l) => (f.tipo === 'fijo' ? l.replace(/ /g, '·') : l.replace(/\t/g, '⇥'))).join('\n');
}
