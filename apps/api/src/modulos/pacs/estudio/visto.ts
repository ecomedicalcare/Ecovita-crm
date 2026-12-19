import { uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { id as idDe, log, s, type Quien } from '../comun';

/**
 * pacs-m1 (PAC-10, invariante I3): abrir un estudio y pedir los datos de su PDF quedan en la bitácora desde el servidor
 * (antes dependía de que el navegador avisara). Una vez cada 10 minutos por usuario, estudio y tipo, para que recargar no
 * llene la bitácora.
 */
const vistos = new Map<string, number>();
const DIEZ_MIN = 10 * 60 * 1000;

export async function registrarVista(q: Quien, p: Peticion, estudioId: unknown, tipo: 'ver' | 'pdf') {
  const e = idDe(estudioId), k = `${q.uid}:${e}:${tipo}`, ahora = Date.now();
  if (!e || (vistos.get(k) ?? 0) > ahora - DIEZ_MIN) return;
  vistos.set(k, ahora);
  if (vistos.size > 5000) for (const [c, t] of vistos) if (t < ahora - DIEZ_MIN) vistos.delete(c);
  const n = await uno<{ n: string }>('SELECT numero_estudio AS n FROM pacs.estudios WHERE id = :id', { id: e });
  if (n) await log(q, tipo === 'ver' ? 'pacs_ver' : 'pacs_pdf_datos', tipo === 'ver' ? `Estudio ${s(n.n)} abierto` : `Datos del PDF del informe ${s(n.n)} (vista, impresión, descarga o envío)`, p, e);
}
