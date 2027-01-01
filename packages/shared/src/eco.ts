import { z } from 'zod';
import { contextoEcoSchema, pedidoEcoSchema, type ElegirEco, type PedidoEco, type PropuestaEco } from './eco-acciones.js';
import type { DocumentoEco, FormaImagen, FuenteEco, PuedeIaEco } from './eco-ia.js';

/**
 * eco-1 (Carlos, 25-dic-2026): Eco gratis. Contesta preguntas sobre Ecognia con su propia guía y un buscador propio, sin
 * ningún modelo de IA ni servicio de pago. El motor y la guía viven en la API (apps/api/src/modulos/eco); aquí va solo lo
 * que viaja entre la web y la API. Plan: docs/plan-eco-gratis.md.
 */

/** Lo que se puede tocar en una respuesta: abrir una ruta, un módulo del menú, el formulario de la cita o un recorrido (`clave` null = elegir cuál). */
export type AccionEco =
  | { tipo: 'ir'; ruta: string; txt: string }
  | { tipo: 'modulo'; clave: string; txt: string }
  | { tipo: 'cita'; txt: string }
  | { tipo: 'recorrido'; clave: ClaveRecorrido | null; txt: string }
  /** eco-17 · Abre la lista de todo lo que se le puede preguntar. */
  | { tipo: 'preguntas'; txt: string }
  /** eco-21 · Abre lo que Eco recuerda de esta persona. */
  | { tipo: 'memoria'; txt: string };

/** eco-3 · Los módulos con recorrido; los pasos están en `recorridos/` (desde eco-9 los usa también la API, para leerlos en voz alta). */
export const CLAVES_RECORRIDO = [
  'general', 'dashboard', 'agenda', 'tareas', 'apps',
  'consultorio', 'pacientes', 'medicos', 'mis_honorarios', 'historia_clinica', 'evaluacion_medica', 'notas_evolucion', 'pacs', 'empresas', 'reporte_salud',
  'recetas', 'ordenes', 'certificados', 'documentos_legales', 'plantillas', 'vademecum',
  'facturacion', 'certificacion_ecf', 'compras', 'gasto_express', 'nomina', 'tesoreria', 'contabilidad', 'reportes', 'ars', 'contactos', 'item', 'inventario',
  'configuracion', 'usuarios', 'perfil', 'ayuda',
  // eco-17: las acciones, lo que faltaba y las páginas de Configuraciones
  'estudio_nuevo', 'paciente_nuevo', 'factura_nueva', 'caja', 'pos', 'item_nuevo', 'precios_masivos', 'plantillas_informe', 'conversaciones', 'basedatos',
  'cfg_empresa', 'cfg_documentos', 'cfg_servicios', 'cfg_maestros', 'cfg_seguridad', 'cfg_finanzas', 'cfg_nomina', 'cfg_inteligencia', 'cfg_hub',
] as const;
export type ClaveRecorrido = (typeof CLAVES_RECORRIDO)[number];
/** eco-17 · Los recorridos que no son un módulo del menú: dónde están, de qué módulo salen y quién puede verlos. */
export interface PantallaRecorrido { titulo: string; modulo: string; icono: string; ruta: string; permiso: string | null; soloSuper?: boolean }
export const PANTALLAS_RECORRIDO: Readonly<Partial<Record<ClaveRecorrido, PantallaRecorrido>>> = {
  estudio_nuevo: { titulo: 'Hacer un estudio y su informe', modulo: 'pacs', icono: 'scan-line', ruta: '/pacs/nuevo', permiso: 'puede_crear_pacs' },
  paciente_nuevo: { titulo: 'Registrar un paciente', modulo: 'pacientes', icono: 'user-plus', ruta: '/pacientes/nuevo', permiso: 'puede_crear_pacientes' },
  factura_nueva: { titulo: 'Hacer una factura', modulo: 'facturacion', icono: 'receipt', ruta: '/ventas/nueva', permiso: 'puede_crear_facturas' },
  caja: { titulo: 'Abrir y cerrar la caja', modulo: 'facturacion', icono: 'banknote', ruta: '/ventas/caja', permiso: 'puede_ver_facturas' },
  pos: { titulo: 'Vender en el punto de venta', modulo: 'facturacion', icono: 'shopping-cart', ruta: '/pos', permiso: 'puede_crear_facturas' },
  item_nuevo: { titulo: 'Agregar un servicio o producto', modulo: 'item', icono: 'plus', ruta: '/item/nuevo', permiso: 'puede_crear_items' },
  precios_masivos: { titulo: 'Cambiar muchos precios', modulo: 'item', icono: 'percent', ruta: '/item/masivos', permiso: 'puede_ver_items' },
  plantillas_informe: { titulo: 'Plantillas de informe', modulo: 'pacs', icono: 'layout-template', ruta: '/pacs/plantillas', permiso: 'puede_editar_pacs' },
  basedatos: { titulo: 'Base de datos y respaldos', modulo: 'basedatos', icono: 'database', ruta: '/base-datos', permiso: null, soloSuper: true },
};
export const tieneRecorrido = (k: string): k is ClaveRecorrido => (CLAVES_RECORRIDO as readonly string[]).includes(k);

/** Un tema de la guía, para ofrecerlo como botón. */
export interface TemaEco { id: string; titulo: string }

/**
 * respuesta = la encontró · opciones = varias se parecen y pregunta cuál (no adivina) · sin_permiso = existe, pero esta
 * persona no puede verlo · no_entendida = no la tiene (queda anotada para enseñársela).
 */
export type ResultadoEco = 'respuesta' | 'opciones' | 'sin_permiso' | 'no_entendida';

export interface RespuestaEco {
  /** Para opinar sobre ella o elegir una opción; null si no se pudo anotar. */
  turno: number | null;
  resultado: ResultadoEco;
  titulo: string;
  /** Texto simple; lo que va entre **dobles asteriscos** se ve en negrita. */
  texto: string;
  /** Lo que Eco puede leer en voz alta: nunca lleva nombres de pacientes, porque lo oye quien esté cerca. */
  voz: string;
  /** eco-9 · Permiso para que ElevenLabs lea `voz` tal cual; falta si no puede salir de Ecognia o si esa voz está apagada. */
  firma?: string;
  /** eco-17 · Lleva montos del negocio: al encender la voz no se lee lo que ya estaba en la pantalla. */
  dinero?: boolean;
  pasos: string[];
  acciones: AccionEco[];
  opciones: TemaEco[];
  relacionadas: TemaEco[];
  /** eco-6 · Lo que Eco puede hacer si la persona dice «Sí, hazlo». */
  propuesta?: PropuestaEco;
  /** eco-6 · Hay varias (tareas o citas) y pregunta cuál. */
  elegir?: ElegirEco[];
  /** eco-13 · A la orden le falta un dato y Eco lo está preguntando: lo próximo que diga la persona lo completa. */
  pendiente?: PedidoEco;
  /** eco-7 · `texto` = la contestó la IA de pago; `ecognia` = la IA la entendió y contestó Ecognia con sus datos (eso nunca vuelve a la IA). */
  ia?: 'texto' | 'ecognia';
  /** eco-18 · Eco no lo entendió bien (o le piden varias cosas) y la IA puede ayudar: la pantalla se lo pasa sin que la persona toque nada. */
  aIa?: boolean;
  /** eco-18 · Lo que se fue haciendo para contestar, y los pasos que escribió la IA, para entender lo que se diga después. */
  hice?: string[];
  plan?: string;
  /** eco-7b · Lo que escribió, pidió o consultó la IA. */
  documento?: DocumentoEco;
  imagen?: { descripcion: string; forma: FormaImagen };
  fuentes?: FuenteEco[];
}

/** eco-17 · Todo lo que esta persona le puede preguntar a Eco, por módulo. `ejemplos` = otras formas de decirlo, para el buscador. */
export interface PreguntaEco extends TemaEco { ejemplos: string[] }
export interface CatalogoEco { grupos: { modulo: string; titulo: string; preguntas: PreguntaEco[] }[]; total: number }

/** `ia` = lo que esta persona puede pedirle a la IA de pago (eco-7); null si no puede. */
export interface InicioEco { sugerencias: TemaEco[]; modulo: string | null; ia?: PuedeIaEco | null }

/** eco-1b · El resultado de un módulo alrededor de la esfera, y lo que se abre al tocarlo. */
export interface TarjetaEco {
  clave: string;
  /** Nombre del módulo, como se llama en el menú. */
  titulo: string;
  valor: number;
  /** El valor es dinero (pesos). */
  dinero: boolean;
  /** Qué cuenta el valor: «citas hoy». */
  texto: string;
  /** Lo que conviene saber además: «3 por confirmar». */
  detalle: string;
  /** Hay algo por atender. */
  aviso: boolean;
  /** Lo que Eco dice en voz alta: nunca lleva nombres de pacientes ni títulos escritos por personas. */
  frase: string;
  firma?: string;
  filas: { txt: string; valor: string }[];
  pregunta: TemaEco | null;
  accion: AccionEco;
}
/** Solo trae los módulos que esta persona puede ver. `fallas` = los que no se pudieron leer ahora. */
export interface ResumenEco { frase: string; /** Como en `RespuestaEco`. */ firma?: string; tarjetas: TarjetaEco[]; fallas: string[] }

/**
 * eco-5 · Lo que Eco dice por su cuenta: `dia` (la primera vez del día), `cierre` (al final de la tarde, si queda algo),
 * `bienvenida` (una vez por persona, eco-11), `semana` (una vez por semana, a quien puede ver el dinero) y `nuevo` (algo por atender que subió desde la última vez).
 */
export interface NovedadEco {
  tipo: 'bienvenida' | 'dia' | 'cierre' | 'semana' | 'nuevo';
  /** Solo en `nuevo`: la tarjeta que subió y su cuenta, para no repetirla. */
  clave: string | null;
  valor: number;
  titulo: string;
  frase: string;
  filas: { txt: string; valor: string }[];
  /** Trae cifras del negocio: sale tapada hasta que la persona la pide, porque la pantalla la ve quien esté cerca. */
  tapada: boolean;
  accion: AccionEco | null;
}
export interface NovedadesEco { encendidos: boolean; novedades: NovedadEco[] }

const pagina = z.string().max(200).default('');
/** Una pregunta escrita, un tema tocado (`turno` = la pregunta de la que salió esa opción) o la tarea o cita elegida para una acción. */
export const preguntarEcoSchema = z.union([
  z.object({ tema: z.string().min(1).max(80), turno: z.number().int().positive().nullish(), pagina }),
  z.object({ pedido: pedidoEcoSchema, pagina }),
  z.object({ texto: z.string().trim().min(1, 'Escribe tu pregunta.').max(300, 'Escribe la pregunta en menos de 300 letras.'), pagina, contexto: contextoEcoSchema.optional() }),
]);
export type PreguntarEco = z.input<typeof preguntarEcoSchema>;
export const opinarEcoSchema = z.object({ turno: z.number().int().positive(), sirvio: z.boolean(),
  /** Lo que preguntó: solo se guarda (limpio) si no le sirvió. */
  pregunta: z.string().max(300).default('') });

export const vistoEcoSchema = z.union([
  z.object({ tipo: z.enum(['bienvenida', 'dia', 'cierre', 'semana', 'opiniones']) }),
  z.object({ tipo: z.literal('nuevo'), clave: z.string().min(1).max(40), valor: z.number().int().min(0).max(1_000_000) }),
]);
export type VistoEco = z.input<typeof vistoEcoSchema>;
export const ajustarEcoSchema = z.object({ encendidos: z.boolean() });

// ── Configuraciones › Inteligencia › Asistente IA (solo superadministrador) ──
export interface PendienteEco {
  /** Preguntas iguales se juntan en una sola fila. */
  clave: string;
  pregunta: string;
  veces: number;
  ultima: string;
  /** no_entendida, opciones (dudó) o no_sirvio (contestó y dijeron que no servía). */
  motivo: 'no_entendida' | 'opciones' | 'no_sirvio';
  /** Lo que la gente eligió después de la duda, o lo que contestó: la sugerencia para enseñarla. */
  sugerido: string | null;
}
export interface FraseEco { id: number; frase: string; tema: string; titulo: string; creada: string; por: string | null }
export interface AdminEco {
  resumen: { preguntas: number; contestadas: number; sirvio: number; no_sirvio: number };
  pendientes: PendienteEco[];
  frases: FraseEco[];
  temas: (TemaEco & { grupo: string })[];
}
export const ensenarEcoSchema = z.object({ clave: z.string().min(1).max(200), tema: z.string().min(1).max(80) });
export const descartarEcoSchema = z.object({ clave: z.string().min(1).max(200) });
export const quitarFraseEcoSchema = z.object({ id: z.number().int().positive() });
