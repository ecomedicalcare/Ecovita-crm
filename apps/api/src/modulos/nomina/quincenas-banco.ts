import { nombreQuincena } from '@ecovita/shared';
import { descifrar } from '@/lib/cifrado';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigir, type Quien } from './comun';
import { c } from './quincenas-leer';

/**
 * Archivo para el banco (nom-4, D5): CSV genérico con los recibos por pagar de quien cobra por transferencia, con la
 * cuenta completa (descifrada solo aquí). Lleva cuentas y salarios: solo lo baja quien paga la nómina y, si la bitácora
 * no lo puede anotar, no sale (SEG-7). El formato propio del banco de la clínica se agrega cuando se sepa cuál es.
 */
type Fila = {
  documento: string;
  nombre: string;
  banco: string | null;
  tipo: string | null;
  cifrada: Buffer | null;
  neto: number;
};

export const cuentaDe = (b: Buffer | null) => {
  try {
    return b ? descifrar(b).toString('utf8') : '';
  } catch {
    return '';
  }
};

export async function exportarBanco(q: Quien, id: number, p: Peticion): Promise<Response> {
  exigir(q, 'puede_pagar_nomina', 'Solo quien paga la nómina puede bajar el archivo del banco.');
  const per = await uno<{ quincena: string; estado: string }>(
    `SELECT to_char(quincena, 'YYYY-MM-DD') AS quincena, estado FROM nomina.periodos WHERE id = :id`,
    { id },
  );
  if (!per) throw new HttpError(404, 'Quincena no encontrada.', 'no_encontrado');
  if (per.estado !== 'aprobada')
    throw new HttpError(409, 'El archivo del banco sale de una quincena aprobada con recibos por pagar.', 'estado');
  const filas = await sel<Fila>(
    `SELECT e.documento, e.nombres || ' ' || e.apellidos AS nombre, e.banco, e.tipo_cuenta AS tipo,
      e.cuenta_cifrada AS cifrada, r.neto::float FROM nomina.recibos r JOIN nomina.empleados e ON e.id = r.empleado_id
    WHERE r.periodo_id = :id AND r.pagado_en IS NULL AND e.forma_pago = 'transferencia' AND r.neto > 0 ORDER BY e.apellidos, e.nombres`,
    { id },
  );
  if (!filas.length) throw new HttpError(409, 'No hay recibos por pagar por transferencia en esta quincena.', 'vacio');
  const ref = `Nomina ${per.quincena}`;
  const lineas = [
    'Cédula;Empleado;Banco;Tipo de cuenta;Cuenta;Monto;Referencia',
    ...filas.map((f) =>
      [
        c(f.documento),
        c(f.nombre),
        c(f.banco ?? ''),
        c(f.tipo ?? ''),
        c(cuentaDe(f.cifrada)),
        f.neto.toFixed(2),
        c(ref),
      ].join(';'),
    ),
  ];
  const total = filas.reduce((s, f) => s + f.neto, 0);
  await registrarLog(
    q.uid,
    'exportar_banco_nomina',
    'nomina',
    `Bajó el archivo del banco de la ${nombreQuincena(per.quincena)} (${filas.length} transferencias, RD$ ${total.toFixed(2)})`,
    p,
    { referencia: id, estricto: true },
  );
  return new Response(`﻿${lineas.join('\r\n')}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'Content-Disposition': `attachment; filename="banco-nomina-${per.quincena}.csv"`,
    },
  });
}
