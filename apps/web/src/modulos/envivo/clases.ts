/** Título de cada bloque de «En vivo»: letra fuerte y el ícono apagado a su lado. */
export const H = 'm-0 flex items-center gap-2 text-base font-extrabold text-foreground [&_svg]:size-4 [&_svg]:text-muted-foreground';

/** Dos columnas desde tablet ancha: la gráfica junto a su dato, nunca apretadas en el celular. */
export const FILA2 = 'grid min-w-0 gap-6 lg:grid-cols-2';

/** Los cobros ocupan dos tercios y caja, excepciones y asistencia van apiladas al lado (escritorio). */
export const FILA3 = 'grid min-w-0 gap-6 xl:grid-cols-3';

/** «lunes», «martes»…: el mismo día de la semana pasada, el que se compara. */
export const DIA_SEMANA = () => new Date().toLocaleDateString('es-DO', { weekday: 'long' });
