/* Generado por tools/extraer-iconos.mjs: copia literal de crm-modern.js › ILUSTRACIONES (CRM PHP). No editar a mano. */
/* eslint-disable */
export const ILUSTRACIONES: Record<string, { etiqueta: string; svg: (u: number) => string }> = {
        'empty-calendar': {
            etiqueta: 'Sin citas',
            svg: function (u) {
                return '' +
                '<defs>' +
                  '<linearGradient id="cA' + u + '" x1="0" y1="0" x2="0" y2="1">' +
                    '<stop offset="0" style="stop-color:var(--ag-primary,#0073e6)"/>' +
                    '<stop offset="1" style="stop-color:var(--ag-primary-dark,#005cc5)"/>' +
                  '</linearGradient>' +
                  '<linearGradient id="cB' + u + '" x1="0" y1="0" x2="1" y2="1">' +
                    '<stop offset="0" style="stop-color:var(--ag-surface,#ffffff)"/>' +
                    '<stop offset="1" style="stop-color:var(--ag-tint-2,#eef2f7)"/>' +
                  '</linearGradient>' +
                '</defs>' +
                '<ellipse cx="82" cy="122" rx="44" ry="6.5" style="fill:var(--ag-text,#1e293b)" opacity=".10"/>' +
                '<g class="crm-illus__float">' +
                  // grosor (extrusión) para el efecto 3D
                  '<rect x="38" y="31" width="92" height="82" rx="16" style="fill:var(--ag-border,#d6dde8)"/>' +
                  // cara del calendario
                  '<rect x="32" y="22" width="92" height="82" rx="16" fill="url(#cB' + u + ')" style="stroke:var(--ag-border,#d6dde8)" stroke-width="1.2"/>' +
                  // cabecera de color
                  '<path d="M32 38a16 16 0 0 1 16-16h60a16 16 0 0 1 16 16v10H32z" fill="url(#cA' + u + ')"/>' +
                  // anillas
                  '<rect x="52" y="12" width="9" height="20" rx="4.5" style="fill:var(--ag-text-faint,#94a3b8)"/>' +
                  '<rect x="95" y="12" width="9" height="20" rx="4.5" style="fill:var(--ag-text-faint,#94a3b8)"/>' +
                  // celdas de días
                  '<g style="fill:var(--ag-tint-2,#e3e9f1)">' +
                    '<rect x="44" y="58" width="14" height="9" rx="3"/><rect x="62" y="58" width="14" height="9" rx="3"/>' +
                    '<rect x="80" y="58" width="14" height="9" rx="3"/><rect x="98" y="58" width="14" height="9" rx="3"/>' +
                    '<rect x="44" y="72" width="14" height="9" rx="3"/><rect x="62" y="72" width="14" height="9" rx="3"/>' +
                    '<rect x="98" y="72" width="14" height="9" rx="3"/>' +
                    '<rect x="44" y="86" width="14" height="9" rx="3"/><rect x="62" y="86" width="14" height="9" rx="3"/>' +
                    '<rect x="80" y="86" width="14" height="9" rx="3"/>' +
                  '</g>' +
                  // celda libre resaltada
                  '<rect x="80" y="72" width="14" height="9" rx="3" style="fill:var(--ag-primary-soft,rgba(0,115,230,.14));stroke:var(--ag-primary,#0073e6)" stroke-width="1.2"/>' +
                  // botón flotante "+"
                  '<circle cx="118" cy="98" r="15" fill="url(#cA' + u + ')"/>' +
                  '<circle cx="118" cy="98" r="15" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>' +
                  '<path d="M118 91v14M111 98h14" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>' +
                '</g>';
            }
        },

        'empty-chart': {
            etiqueta: 'Sin datos',
            svg: function (u) {
                return '' +
                '<defs>' +
                  '<linearGradient id="gA' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ag-primary,#0073e6)"/><stop offset="1" style="stop-color:var(--ag-primary,#0073e6);stop-opacity:.62"/></linearGradient>' +
                  '<linearGradient id="gB' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ag-completada,#0d9488)"/><stop offset="1" style="stop-color:var(--ag-completada,#0d9488);stop-opacity:.62"/></linearGradient>' +
                  '<linearGradient id="gC' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ag-festivo,#8b5cf6)"/><stop offset="1" style="stop-color:var(--ag-festivo,#8b5cf6);stop-opacity:.62"/></linearGradient>' +
                '</defs>' +
                '<ellipse cx="80" cy="122" rx="48" ry="6.5" style="fill:var(--ag-text,#1e293b)" opacity=".10"/>' +
                '<g class="crm-illus__float">' +
                  // base (plataforma) con grosor
                  '<rect x="24" y="100" width="112" height="10" rx="5" style="fill:var(--ag-border,#d6dde8)"/>' +
                  '<rect x="24" y="96" width="112" height="9" rx="4.5" style="fill:var(--ag-surface,#ffffff);stroke:var(--ag-border,#d6dde8)" stroke-width="1.2"/>' +
                  // barras
                  '<rect x="40" y="60" width="22" height="38" rx="7" fill="url(#gA' + u + ')"/>' +
                  '<rect x="69" y="40" width="22" height="58" rx="7" fill="url(#gB' + u + ')"/>' +
                  '<rect x="98" y="68" width="22" height="30" rx="7" fill="url(#gC' + u + ')"/>' +
                  // brillo superior de cada barra
                  '<g fill="#fff" fill-opacity=".28"><rect x="44" y="64" width="6" height="10" rx="3"/><rect x="73" y="44" width="6" height="10" rx="3"/><rect x="102" y="72" width="6" height="10" rx="3"/></g>' +
                  // destellos
                  '<circle cx="128" cy="38" r="4" style="fill:var(--ag-pendiente,#f59e0b)"/>' +
                  '<circle cx="32" cy="44" r="2.6" style="fill:var(--ag-primary,#0073e6)" opacity=".5"/>' +
                '</g>';
            }
        }
};
