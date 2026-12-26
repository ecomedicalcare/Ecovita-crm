/**
 * eco-3 · Un paso de un recorrido: [qué señala, título, explicación]. Lo que se señala se busca por su papel y su nombre
 * accesible («button:Nueva cita»), nunca por clases; con «|» se dan nombres alternativos. Si esta persona no lo ve (por su
 * permiso o por el tamaño de la pantalla), el paso no sale. La prueba e2e 56 avisa si un nombre cambió.
 */
export type Paso = readonly [busca: string, titulo: string, texto: string];
