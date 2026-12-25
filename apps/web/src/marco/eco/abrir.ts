/** Abre a Eco desde cualquier parte (botón de la cabecera, Ctrl+K). Va aparte para no traer el chat al inicio. */
export const abrirEco = () => window.dispatchEvent(new Event('eco:asistente'));
