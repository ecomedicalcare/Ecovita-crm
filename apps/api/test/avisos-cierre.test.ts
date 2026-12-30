import { describe, expect, it } from 'vitest';
import { htmlCierre } from '../src/modulos/avisos/cierre-html';
import type { Cierre } from '../src/modulos/avisos/cierre';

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
