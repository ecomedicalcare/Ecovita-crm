/**
 * doc-2b (BTN-1): el diseño del certificado vive dentro de Plantillas; la página pregunta antes de cambiar de pestaña si
 * quedó un cambio sin guardar. Un indicador simple, sin cargar el editor (que es perezoso).
 */
let sucio = false;
export const marcarDisenoSucio = (v: boolean) => { sucio = v; };
export const disenoSucio = () => sucio;
