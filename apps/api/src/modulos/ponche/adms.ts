import { normalizarCodigo, type FilaReloj } from '@ecovita/shared';
import { permitir } from '@/lib/limites';
import { ej, uno } from '@/lib/pg';
import { peticionDe } from '../acceso/peticion';
import { registrarLog } from '../perfil/registro';
import { COLUMNAS_RELOJ, ingresarMarcas, type RelojDb } from './reloj-ingresar';

/**
 * Protocolo «ADMS / iclock» (pon-3a, R1, R4, R6): lo hablan los ZKTeco con «Cloud Server» y las marcas que usan su firmware
 * (Anviz, Granding, Hysoon, Timmy, Realand…). El reloj llama solo:
 *  - GET  /iclock/cdata?SN=…            pide sus opciones al encenderse;
 *  - POST /iclock/cdata?SN=…&table=ATTLOG  manda las marcas, una por línea: «código ⇥ AAAA-MM-DD HH:MM:SS ⇥ tecla ⇥ …»;
 *  - GET  /iclock/getrequest?SN=…       pregunta si hay órdenes (nunca hay: Ecognia no le manda datos al reloj, R6).
 * El protocolo no lleva llave: el reloj se reconoce por su número de serie y, si se anotó, por su IP. Las demás tablas
 * (OPERLOG, fotos, huellas) se reciben y se descartan: las huellas se quedan en el reloj.
 */
const MAX_CUERPO = 2 * 1024 * 1024;
const texto = (t: string, status = 200) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

/** Opciones que se le dan al reloj: mandar cada marca al momento y todo lo pendiente desde la última vez. */
const opciones = (sn: string) => [
  `GET OPTION FROM: ${sn}`, 'ATTLOGStamp=None', 'OPERLOGStamp=9999', 'ATTPHOTOStamp=9999', 'ErrorDelay=60', 'Delay=30',
  'TransTimes=00:00;14:05', 'TransInterval=1', 'TransFlag=TransData AttLog', 'Realtime=1', 'Encrypt=None', 'ServerVer=Ecognia',
].join('\n');

/** Una línea de ATTLOG → fila del reloj. Las líneas que no se entienden se ignoran. */
export function lineaAttlog(l: string): FilaReloj | null {
  const [pin, hora, estado] = l.split('\t').map((x) => x.trim());
  if (!pin || !hora || !/^[A-Za-z0-9_-]{1,20}$/.test(pin) || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(hora)) return null;
  return { codigo: normalizarCodigo(pin), hora, estado: estado || null };
}

export async function iclock(req: Request, ruta: string): Promise<Response> {
  const u = new URL(req.url);
  const sn = (u.searchParams.get('SN') ?? '').trim().slice(0, 40);
  const p = peticionDe(req);
  if (!sn || !(await permitir(`iclock:${p.ip}`, 240, 60))) return texto('ERROR', 429);
  const reloj = await uno<RelojDb & { activo: boolean; ip: string | null }>(`SELECT ${COLUMNAS_RELOJ}, activo, ip_permitida AS ip
    FROM nomina.relojes_ponche WHERE upper(serie) = upper(:sn) AND conexion = 'adms' AND deleted_at IS NULL`, { sn });
  if (!reloj || !reloj.activo || (reloj.ip && reloj.ip !== p.ip)) {
    // R6: un reloj desconocido o desactivado no entra; se anota una vez por hora para no llenar la bitácora
    if (await permitir(`iclock-rechazo:${sn}`, 1, 3600)) {
      await registrarLog(0, 'reloj_rechazado', 'ponche', `Reloj rechazado (serie ${sn}, IP ${p.ip}): ${!reloj ? 'no está en Relojes' : !reloj.activo ? 'desactivado' : 'IP distinta'}`, p);
    }
    return texto('ERROR', 403);
  }
  await ej(`UPDATE nomina.relojes_ponche SET ultima_conexion = now(), ultima_ip = :ip WHERE id = :id`, { ip: p.ip, id: reloj.id });
  const accion = ruta.replace(/\.aspx$/, '');
  if (accion === 'cdata' && req.method === 'GET') return texto(opciones(sn));
  if (req.method !== 'POST') return texto('OK');
  const cuerpo = await req.text();
  if (cuerpo.length > MAX_CUERPO) return texto('ERROR', 413);
  if (accion !== 'cdata' || (u.searchParams.get('table') ?? '').toUpperCase() !== 'ATTLOG') return texto('OK');
  const filas = cuerpo.split(/\r?\n/).map(lineaAttlog).filter((f): f is FilaReloj => !!f);
  if (!filas.length) return texto('OK: 0');
  await ingresarMarcas(reloj, filas, 'vivo');
  return texto(`OK: ${filas.length}`);
}
