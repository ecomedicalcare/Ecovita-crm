import { describe, expect, it } from 'vitest';
import { htmlCierre } from '../src/modulos/avisos/cierre-html';
import type { Cierre } from '../src/modulos/avisos/cierre';
import { clasificar, clasificarVolumen } from '../src/modulos/avisos/reglas-seguridad';

// av-4: el correo del cierre del día dice lo que hay que revisar y escapa lo que viene de la base
const base: Cierre = {
  desde: '2026-12-30', hasta: '2026-12-30', total: 0, cobros: 0, metodos: [], seguros: [],
  notas: { nombre: '', total: 0, cantidad: 0 }, anulaciones: { nombre: '', total: 0, cantidad: 0 },
  descuentos: { nombre: '', total: 0, cantidad: 0, por: [] }, porCobrar: { nombre: '', total: 0, cantidad: 0 }, turnos: [], origenes: [],
};

describe('htmlCierre', () => {
  it('en un día sin ventas confirma que el cierre corrió', () => {
    expect(htmlCierre(base, 'Clínica', [])).toContain('No hubo cobros');
  });
  it('marca los turnos abiertos, las diferencias y lo atendido sin cobrar', () => {
    const h = htmlCierre({ ...base, total: 1500, cobros: 2, porCobrar: { nombre: '', total: 800, cantidad: 1 },
      turnos: [{ numero: 'CAJ-1', usuario: 'Ana', estado: 'abierta', diferencia: null }, { numero: 'CAJ-2', usuario: 'Luis', estado: 'cerrada', diferencia: -200 }] }, 'Clínica', []);
    expect(h).toContain('Para revisar');
    expect(h).toContain('Turno CAJ-1 de Ana sigue abierto');
    expect(h).toContain('Turno CAJ-2 de Luis: diferencia');
    expect(h).toContain('1 cita atendida sin cobrar');
    expect(h).not.toContain('No hubo cobros');
  });
  it('escapa nombres con HTML', () => {
    const h = htmlCierre({ ...base, turnos: [{ numero: 'CAJ-3', usuario: '<script>x</script>', estado: 'abierta', diferencia: null }] }, 'A&B', []);
    expect(h).not.toContain('<script>');
    expect(h).toContain('A&#38;B');
  });
});

describe('clasificar (avisos de seguridad)', () => {
  it('permisos y borrados para siempre siempre avisan', () => {
    expect(clasificar({ accion: 'editar_permisos', hora: '10:00', dia: 2 }, '07:00', '20:00')?.titulo).toContain('Permisos');
    expect(clasificar({ accion: 'eliminar_permanente_usuario', hora: '10:00', dia: 2 }, '07:00', '20:00')?.titulo).toContain('Borrado');
  });
  it('la entrada avisa solo fuera de horario o en domingo', () => {
    expect(clasificar({ accion: 'login', hora: '10:00', dia: 2 }, '07:00', '20:00')).toBeNull();
    expect(clasificar({ accion: 'login', hora: '22:15', dia: 2 }, '07:00', '20:00')).not.toBeNull();
    expect(clasificar({ accion: 'login', hora: '10:00', dia: 7 }, '07:00', '20:00')).not.toBeNull();
  });
  it('exportar avisa fuera de horario, y siempre si es la lista completa de pacientes o la bitácora', () => {
    const dia = { hora: '10:00', dia: 2 }, noche = { hora: '22:00', dia: 2 };
    expect(clasificar({ accion: 'exportar_citas', ...dia }, '07:00', '20:00')).toBeNull();
    expect(clasificar({ accion: 'exportar_citas', ...noche }, '07:00', '20:00')?.titulo).toContain('fuera de horario');
    expect(clasificar({ accion: 'exportar_mi_pago', ...noche }, '07:00', '20:00')).toBeNull();
    expect(clasificar({ accion: 'exportar_csv', modulo: 'pacientes', ...dia }, '07:00', '20:00')?.titulo).toContain('Lista completa');
    expect(clasificar({ accion: 'exportar_csv', modulo: 'reportes', ...dia }, '07:00', '20:00')).toBeNull();
    expect(clasificar({ accion: 'exportar_bitacora', ...dia }, '07:00', '20:00')?.titulo).toContain('Lista completa');
  });
  it('el volumen avisa solo al llegar al tope', () => {
    expect(clasificarVolumen({ exportaciones: 9, expedientes: 59 })).toEqual([]);
    expect(clasificarVolumen({ exportaciones: 10, expedientes: 60 }).map((x) => x.clave)).toEqual(['exportaciones', 'expedientes']);
  });
  it('lo demás no avisa', () => {
    expect(clasificar({ accion: 'crear_cita', hora: '23:00', dia: 7 }, '07:00', '20:00')).toBeNull();
  });
});

describe('pdfCierre', () => {
  it('arma un PDF con acentos y sin romperse con emojis o muchas filas', async () => {
    const { pdfCierre } = await import('../src/modulos/avisos/cierre-pdf');
    const filas = Array.from({ length: 80 }, (_, i) => ({ nombre: `Señora Peña ${i} 💵`, total: 100 * i, cantidad: i }));
    const b = await pdfCierre({ ...base, total: 5000, cobros: 3, metodos: filas }, 'Clínica Ñandú');
    expect(b.subarray(0, 5).toString()).toBe('%PDF-');
    expect(b.length).toBeGreaterThan(1500);
  });
});
