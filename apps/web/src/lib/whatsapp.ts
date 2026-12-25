/** Enlace que abre el chat de WhatsApp de un número dominicano (10 dígitos → se le pone el 1), con el mensaje escrito si se da. */
export const enlaceWa = (telefono: string, texto = '') => {
  const n = telefono.replace(/\D/g, '');
  return `https://wa.me/${n.length === 10 ? '1' : ''}${n}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
};
/** El mensaje de siempre para hablarle al paciente de su cita: nunca lleva el estudio ni otro dato clínico. */
export const textoCita = (nombre: string) => `Hola ${nombre.trim().split(/\s+/)[0]}, le escribimos de la clínica sobre su cita.`;
