import { z } from 'zod';

/** Respaldos de la base (res-1, docs/plan-respaldos.md): lo que viaja entre la API y /base-datos, y la regla 7/4/12. */
export type EstadoRespaldo = 'en_curso' | 'listo' | 'error';
export interface Respaldo {
  id: number; tipo: 'auto' | 'manual'; estado: EstadoRespaldo; bytes: number | null; tablas: number | null; filas: number | null;
  sha256: string | null; huella: string; error: string | null; creado_en: string; fin_en: string | null;
  /** false = la fila está pero el archivo ya no existe en el disco. */
  hayArchivo: boolean;
  /** Ya hay una copia comprobada en OneDrive (res-2). */
  enNube: boolean;
  /** Prueba de restauración de este respaldo (res-3); null = no se le hizo. */
  prueba: 'en_curso' | 'bien' | 'mal' | 'no_pudo' | null;
  pruebaError: string | null;
}

/** Prueba de restauración (res-3): la última que salió bien y, si la última de todas falló, por qué. */
export interface EstadoPrueba {
  bien: string | null;
  falla: { en: string; error: string } | null;
  /** Más de DIAS_AVISO_PRUEBA sin una que salga bien. */
  atrasada: boolean;
}

/** Copia fuera del servidor (res-2): OneDrive de la clínica. */
export interface EstadoNube {
  /** La app de Microsoft está puesta en el servidor. */
  disponible: boolean;
  conexion: { cuenta: string; desde: string } | null;
  copiando: boolean;
  /** Microsoft dejó de aceptar el permiso: hay que volver a conectar. */
  reconectar: boolean;
  /** Pasaron más de HORAS_AVISO sin una copia completa. */
  atrasada: boolean;
  /** Última vez que no quedó nada por copiar. */
  completa: string | null;
  error: string | null;
  archivos: { copiados: number; total: number | null };
  /** Archivos que desaparecieron de golpe del servidor y esperan que el superadmin diga si fue a propósito; 0 = ninguno. */
  perdidos: number;
}
export interface EstadoRespaldos {
  clave: { huella: string; creado_en: string } | null;
  /** Pasaron más de HORAS_AVISO sin un respaldo listo (o el último intento falló). */
  atrasado: boolean;
  ultimo: string | null;
  /** Hay un correo al que avisar si falla. */
  avisa: boolean;
  nube: EstadoNube;
  prueba: EstadoPrueba;
  lista: Respaldo[];
}
/** Se ve una sola vez: `recuperacion` no se guarda en ningún lado del servidor. */
export interface ClaveNueva { publica: string; huella: string; recuperacion: string }

export const activarClaveSchema = z.object({ publica: z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'Clave no válida.'), password: z.string().min(1).max(200) });

export const conectarNubeSchema = z.object({ password: z.string().min(1).max(200) });

/** Una copia en OneDrive se borra a los 90 días de faltar el archivo en el servidor: da tiempo a notar un borrado por error. */
export const DIAS_SIN_ORIGINAL = 90;
export const HORAS_AVISO = 26;
export const GUARDAR = { diarios: 7, semanales: 4, mensuales: 12, diasManual: 30 } as const;

/** Día de Santo Domingo (UTC−4, sin horario de verano), «AAAA-MM-DD». */
const dia = (d: Date) => new Date(d.getTime() - 4 * 3600_000).toISOString().slice(0, 10);
/** Lunes de la semana de ese día. */
const semana = (f: string) => {
  const d = new Date(`${f}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/**
 * Los respaldos listos que ya sobran: se queda el más nuevo de cada uno de los últimos 7 días, 4 semanas y 12 meses en
 * que hubo respaldo, y todo lo pedido a mano durante 30 días. Se cuentan días con respaldo, no días de calendario: si el
 * respaldo dejó de correr, lo viejo no se borra.
 */
export function respaldosQueSobran(lista: { id: number; tipo: 'auto' | 'manual'; creado_en: string }[], ahora = new Date()): number[] {
  const orden = [...lista].sort((a, b) => Date.parse(b.creado_en) - Date.parse(a.creado_en) || b.id - a.id);
  const quedan = new Set<number>();
  const primeros = (grupo: (f: string) => string, n: number) => {
    const vistos = new Set<string>();
    for (const r of orden) {
      const g = grupo(dia(new Date(r.creado_en)));
      if (vistos.has(g)) continue;
      if (vistos.size === n) break;
      vistos.add(g);
      quedan.add(r.id);
    }
  };
  primeros((f) => f, GUARDAR.diarios);
  primeros(semana, GUARDAR.semanales);
  primeros((f) => f.slice(0, 7), GUARDAR.mensuales);
  const corte = ahora.getTime() - GUARDAR.diasManual * 86_400_000;
  for (const r of orden) if (r.tipo === 'manual' && Date.parse(r.creado_en) >= corte) quedan.add(r.id);
  return orden.filter((r) => !quedan.has(r.id)).map((r) => r.id);
}

/** ¿Toca el respaldo del día? Desde las 2 a. m., una vez al día y con 3 intentos fallidos como mucho. */
export const HORA_RESPALDO = 2;
export function tocaRespaldo(hoy: { listos: number; errores: number }, ahora = new Date()): boolean {
  const hora = new Date(ahora.getTime() - 4 * 3600_000).getUTCHours();
  return hora >= HORA_RESPALDO && hoy.listos === 0 && hoy.errores < 3;
}

/** ¿Toca probar a restaurar? Una vez al mes; si la última no salió bien o nunca se hizo, con el próximo respaldo. */
export const DIAS_PRUEBA = 30, DIAS_AVISO_PRUEBA = 35;
export const tocaPrueba = (ultima: { en: Date; bien: boolean } | null, ahora = Date.now()) => !ultima?.bien || ahora - ultima.en.getTime() >= DIAS_PRUEBA * 86_400_000;
