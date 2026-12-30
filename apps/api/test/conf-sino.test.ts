import { describe, expect, it } from 'vitest';
import { respuestaSiNo } from '../src/modulos/conversaciones/siNo';

describe('respuesta SÍ / NO al recordatorio por WhatsApp', () => {
  it('entiende el sí', () => {
    for (const t of ['Sí', 'si', 'SI!', 'Confirmo', 'ok', '1', 'sí 👍', 'Yes', 'yes!', 'I confirm']) expect(respuestaSiNo(t)).toBe('si');
  });
  it('entiende el no', () => {
    for (const t of ['No', 'no puedo', 'Cancelar', '2', "I can't", 'Cancel']) expect(respuestaSiNo(t)).toBe('no');
  });
  it('no toma como respuesta una pregunta o un texto largo', () => {
    for (const t of ['¿Si puedo ir mañana a las 3?', 'no sé', 'hola', 'Sí, pero quisiera cambiar la hora para la tarde por favor']) expect(respuestaSiNo(t)).toBeNull();
  });
});
