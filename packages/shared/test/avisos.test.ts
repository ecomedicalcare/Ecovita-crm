import { describe, expect, it } from 'vitest';
import { guardarSuscripcionesSchema, normalizarSuscripciones, temasPermitidos, type SuscripcionAviso } from '../src/avisos';

describe('avisos al celular (av-1)', () => {
  it('el superadministrador recibe todos los temas', () => {
    expect(temasPermitidos([], 'superadmin').map((t) => t.clave)).toEqual(['cobros', 'anulaciones', 'caja', 'asistencia', 'ponche', 'seguridad']);
  });

  it('Recursos Humanos con asistencia en vivo no ve nada de dinero', () => {
    const temas = temasPermitidos(['puede_ver_asistencia_vivo', 'puede_avisos_ponche'], 'editor').map((t) => t.clave);
    expect(temas).toEqual(['asistencia', 'ponche']);
  });

  it('sin permisos de avisos no hay temas', () => {
    expect(temasPermitidos(['puede_ver_facturas', 'puede_ver_citas'], 'editor')).toEqual([]);
  });

  it('descarta lo que el permiso no da y las frecuencias que no aplican', () => {
    const pedidas: SuscripcionAviso[] = [
      { tema: 'cobros', canal: 'correo', frecuencia: 'hora', activo: true },
      { tema: 'asistencia', canal: 'correo', frecuencia: 'hora', activo: true },
      { tema: 'ponche', canal: 'correo', frecuencia: 'cierre', activo: true },
    ];
    expect(normalizarSuscripciones(pedidas, ['asistencia', 'ponche'])).toEqual([pedidas[1]]);
  });

  it('el esquema rechaza un tema desconocido y una frecuencia que no aplica', () => {
    expect(guardarSuscripcionesSchema.safeParse({ suscripciones: [{ tema: 'nomina', canal: 'correo', frecuencia: 'hora', activo: true }] }).success).toBe(false);
    expect(guardarSuscripcionesSchema.safeParse({ suscripciones: [{ tema: 'caja', canal: 'correo', frecuencia: 'hora', activo: true }] }).success).toBe(false);
    expect(guardarSuscripcionesSchema.safeParse({ suscripciones: [{ tema: 'caja', canal: 'correo', frecuencia: 'cierre', activo: true }] }).success).toBe(true);
  });
});
