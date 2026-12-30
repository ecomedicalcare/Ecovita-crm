import { NOMBRE_MARCA, type AvisoPonche, type TipoMarca } from '@ecovita/shared';
import { uno, type Cliente } from '@/lib/pg';
import { avisosPonche } from '../ponche/avisos';
import { encolar } from './cola';
import { abreviar } from './envivo';

/**
 * Asistencia y ponche fuera del CRM (av-5, plan §4.6). Cada entrada y salida va al tema «Asistencia en vivo» (lo que
 * Recursos Humanos pidió: quién llegó y a qué hora); las irregularidades que la campana ya calcula (tardanza, falta,
 * jornada incompleta, reloj callado) y las marcas corregidas a mano van a «Irregularidades del ponche». Solo nombres
 * del equipo, nunca la foto ni la ubicación. Nadie se marca la salida solo (plan §8).
 */
const ZONA = 'America/Santo_Domingo';
/** Las marcas que llegan tarde (sin internet, un reloj que se descarga) no avisan «en vivo»: ya pasó. */
const VIVO_MS = 30 * 60_000;

export async function avisarMarca(c: Cliente, empleadoId: number, tipo: TipoMarca, horaMs: number, origen: string) {
  if (Date.now() - horaMs > VIVO_MS || (tipo !== 'entrada' && tipo !== 'salida')) return;
  await c.query('SAVEPOINT aviso_marca');
  try {
    const e = await uno<{ nombre: string; hora: string }>(`SELECT e.nombres || ' ' || e.apellidos AS nombre, to_char(to_timestamp(:h / 1000.0) AT TIME ZONE '${ZONA}', 'HH24:MI') AS hora
      FROM nomina.empleados e WHERE e.id = :e`, { e: empleadoId, h: horaMs }, c);
    if (e) await encolar({ eventoId: `marca:${empleadoId}:${horaMs}`, tema: 'asistencia', titulo: `${tipo === 'entrada' ? '🟢' : '⚪'} ${abreviar(e.nombre)}: ${NOMBRE_MARCA[tipo].toLowerCase()} ${e.hora}`,
      cuerpo: `${NOMBRE_MARCA[tipo]} a las ${e.hora} · ${ORIGEN[origen] ?? origen}`, url: '/en-vivo' }, c);
    await c.query('RELEASE SAVEPOINT aviso_marca');
  } catch (x) {
    await c.query('ROLLBACK TO SAVEPOINT aviso_marca').catch(() => undefined);
    console.error('[avisos] marca:', (x as Error).message);
  }
}
const ORIGEN: Record<string, string> = { movil: 'desde su teléfono', kiosco: 'en la tableta', reloj: 'en el reloj', ajuste: 'corregida a mano' };

export async function avisarCorreccion(c: Cliente, ajusteId: number, nombre: string, tipo: TipoMarca, por: number) {
  await c.query('SAVEPOINT aviso_ajuste');
  try {
    const x = await uno<{ hora: string; quien: string }>(`SELECT to_char(a.hora AT TIME ZONE '${ZONA}', 'DD/MM HH24:MI') AS hora,
        coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = :u), '') AS quien FROM nomina.ajustes_marca a WHERE a.id = :id`, { id: ajusteId, u: por }, c);
    await encolar({ eventoId: `ajuste:${ajusteId}`, tema: 'ponche', irregular: true, titulo: `✏️ Marca corregida a mano: ${abreviar(nombre)}`,
      cuerpo: `${NOMBRE_MARCA[tipo]} ${x?.hora ?? ''} · aprobó ${x?.quien || '—'}`, url: '/nomina?pestana=ponche' }, c);
    await c.query('RELEASE SAVEPOINT aviso_ajuste');
  } catch (e) {
    await c.query('ROLLBACK TO SAVEPOINT aviso_ajuste').catch(() => undefined);
    console.error('[avisos] corrección:', (e as Error).message);
  }
}

const TEXTO: Record<AvisoPonche['tipo'], (a: AvisoPonche) => [string, string]> = {
  tarde: (a) => [`⏰ ${abreviar(a.nombre)} ${a.llego ? `llegó ${a.minutos} min tarde` : 'no ha llegado'}`, `Entrada esperada ${a.entrada}${a.llego ? ` · llegó ${a.llego}` : ` · lleva ${a.minutos} min`}`],
  falta: (a) => [`❌ ${abreviar(a.nombre)} faltó`, `Turno del ${a.fecha} (entrada ${a.entrada}) sin ninguna marca`],
  incompleta: (a) => [`⚠️ ${abreviar(a.nombre)} no cerró su jornada`, `${a.fecha}: entró ${a.llego ?? '—'} y no marcó la salida`],
  reloj: (a) => [`📡 Reloj «${a.nombre}» sin conexión`, `Lleva ${Math.round(a.minutos / 60)} h sin hablar con Ecognia (última vez ${a.llego ?? '—'})`],
};

/** Lo llama el cron: las irregularidades del ponche de ahora. El id del aviso es por persona y día: cada una sale una vez. */
export async function encolarIrregularidadesPonche() {
  let n = 0;
  for (const a of await avisosPonche()) {
    const [titulo, cuerpo] = TEXTO[a.tipo](a);
    await encolar({ eventoId: `ponche:${a.id}`, tema: 'ponche', irregular: a.tipo !== 'tarde', titulo, cuerpo, url: '/nomina?pestana=ponche' });
    n++;
  }
  return n;
}
