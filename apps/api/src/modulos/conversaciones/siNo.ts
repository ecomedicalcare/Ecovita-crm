/** Lo que se lee de la respuesta al recordatorio por WhatsApp (tanda L, 29-dic-2026). Sin base de datos, para probarlo solo. */
export const PIE_CONFIRMAR = 'Responda SÍ para confirmar su cita o NO si no puede venir.';

const SI = /^(s[ií]|si+|s[ií] confirmo|confirmo|confirmar|confirmada|ok|okay|de acuerdo|yes|yeah|i confirm|confirm|1)[\s.!👍]*$/i;
const NO = /^(no|no puedo|no podr[ée]|cancelar|cancela|i can'?t|cannot|cancel|2)[\s.!]*$/i;
export const respuestaSiNo = (t: string): 'si' | 'no' | null => {
  const x = t.trim().normalize('NFC');
  return x.length > 25 ? null : SI.test(x) ? 'si' : NO.test(x) ? 'no' : null;
};
