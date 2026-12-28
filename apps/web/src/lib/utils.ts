import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Clases propias de estilos/tokens.css que tailwind-merge debe conocer para no borrar la que no corresponde:
// `bg-degradado` es una imagen de fondo (convive con `bg-primary`, que es el color), `shadow-…` son sombras y
// `text-2xs`, `text-dato`… son tamaños de letra.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'bg-image': ['bg-degradado'],
      shadow: [
        'shadow-boton',
        'shadow-boton-hover',
        'shadow-peligro',
        'shadow-card',
        'shadow-card-hover',
        'shadow-cita',
        'shadow-cita-alzada',
        'shadow-hoy',
        'shadow-mes',
        'shadow-mes-alzado',
        'shadow-hondo',
        'shadow-control',
        'shadow-elev-1',
        'shadow-elev-2',
        'shadow-elev-3',
        'shadow-burb',
        'shadow-bandera',
        'shadow-bandera-osc',
        'shadow-avatar',
        'shadow-vuela',
      ],
      // Tamaños de letra propios (tokens.css y tokens-agenda.css): sin esto se toman por colores y `text-foreground` los borra
      'font-size': [
        {
          text: [
            '2xs',
            'micro',
            // Escala de la línea gráfica (tokens-linea.css)
            'display',
            // Gráficas del kit (tokens-graficas.css)
            'graf-eje',
            'graf-2xs',
            'graf-xs',
            'graf-sm',
            'graf',
            'graf-md',
            'graf-lg',
            'graf-tabla',
            'graf-titulo',
            'graf-valor',
            // Piezas del kit (tokens-kit-piezas.css)
            'pz-62',
            'pz-64',
            'pz-68',
            'pz-72',
            'pz-74',
            'pz-76',
            'pz-78',
            'pz-80',
            'pz-82',
            'pz-84',
            'pz-85',
            'pz-86',
            'pulso',
            'titulo',
            'seccion',
            'cuerpo',
            'etiqueta',
            'apoyo',
            'antetitulo',
            'cifra',
            'dato',
            'monto',
            'chip',
            'anio',
            'tv-pie',
            'tv-sub',
            'tv-fecha',
            'tv-vacio',
            'tv-marca',
            'tv-titulo',
            'tv-reloj',
            'tv-h2',
            'tv-nombre',
            'tv-nombre-grande',
            'tv-detalle',
            'tv-min',
            'tv-etiqueta',
            'tv-turno',
            'tv-prueba',
            'tv-llamado',
            'tv-destino',
            'tv-estudio',
            'tv-campana',
            'tv-pregunta',
            'tv-ayuda',
            'tv-omitir',
            'tv-cerrado',
            'tv-abre',
          ],
        },
      ],
    },
  },
});

/** Une clases condicionales (clsx) y resuelve choques de Tailwind (tailwind-merge): la última clase de cada propiedad gana. */
export function cn(...entradas: ClassValue[]) {
  return twMerge(clsx(entradas));
}
