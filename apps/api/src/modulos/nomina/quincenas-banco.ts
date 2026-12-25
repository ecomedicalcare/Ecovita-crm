import { NOMBRE_BANCO, archivoBanco, formatoDe, nombrePeriodo, type FilaBanco, type TipoPeriodo } from '@ecovita/shared';
import { descifrar } from '@/lib/cifrado';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { configBanco } from './banco-formato';
import { exigir, hoyRD, type Quien } from './comun';

/**
 * Archivo para el banco (nom-4 D5, nom-6): los recibos por pagar de quien cobra por transferencia, en el formato del banco
 * que eligió el centro (Banreservas, Popular, BHD León o el suyo). La cuenta completa se descifra solo aquí. Lleva
 * cuentas y salarios: solo lo baja quien paga la nómina y, si la bitácora no lo puede anotar, no sale (SEG-7).
 */
type Fila = {
  documento: string;
  nombre: string;
  tipo: string | null;
  cifrada: Buffer | null;
  neto: number;
  correo: string | null;
  codigo: string;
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
  const cfg = await configBanco();
  if (!cfg)
    throw new HttpError(
      409,
      'Primero elige el banco de la clínica en Configuraciones › Nómina y personal › Banco y declaraciones.',
      'banco',
    );
  const per = await uno<{ quincena: string; estado: string; tipo: TipoPeriodo; anio: number | null; etiqueta: string | null; aprobo: number | null }>(
    `SELECT to_char(quincena, 'YYYY-MM-DD') AS quincena, estado, tipo, anio, etiqueta, aprobado_por::int AS aprobo FROM nomina.periodos WHERE id = :id`,
    { id },
  );
  if (!per) throw new HttpError(404, 'Esa quincena ya no existe: actualiza la lista.', 'no_encontrado');
  if (per.estado !== 'aprobada')
    throw new HttpError(409, 'El archivo del banco sale de una quincena aprobada con recibos por pagar.', 'estado');
  // nom-9 (Carlos 15-dic-2026): el archivo es para pagar, así que quien aprobó la corrida tampoco lo baja
  if (per.aprobo === q.uid) throw new HttpError(403, 'Aprobaste esta quincena: el archivo del banco lo baja quien la paga.', 'propia');
  const filas = await sel<Fila>(
    `SELECT e.documento, e.nombres || ' ' || e.apellidos AS nombre, e.tipo_cuenta AS tipo, e.cuenta_cifrada AS cifrada,
      r.neto::float, e.correo, coalesce(e.codigo, '') AS codigo FROM nomina.recibos r JOIN nomina.empleados e ON e.id = r.empleado_id
    WHERE r.periodo_id = :id AND r.pagado_en IS NULL AND e.forma_pago = 'transferencia' AND r.neto > 0 ORDER BY e.apellidos, e.nombres`,
    { id },
  );
  if (!filas.length) throw new HttpError(409, 'No hay recibos por pagar por transferencia en esta quincena.', 'vacio');
  const datos: FilaBanco[] = filas.map((f) => ({
    documento: f.documento,
    nombre: f.nombre,
    cuenta: cuentaDe(f.cifrada),
    monto: f.neto,
    correo: f.correo ?? '',
    codigo: f.codigo,
    tipoCuenta: f.tipo === 'corriente' ? 'corriente' : f.tipo === 'ahorro' ? 'ahorro' : null,
  }));
  // Un pago sin cuenta lo rechaza el banco: mejor decirlo antes de subir el archivo
  const sinCuenta = datos.filter((d) => !d.cuenta).map((d) => d.nombre);
  if (sinCuenta.length)
    throw new HttpError(
      409,
      `Falta la cuenta de banco de: ${sinCuenta.slice(0, 5).join(', ')}${sinCuenta.length > 5 ? '…' : ''}. Complétela en su ficha.`,
      'cuenta',
    );
  const f = formatoDe(cfg);
  const [rnc = '', empresa = ''] = await Promise.all([cfgTexto('clinic_rnc', ''), cfgTexto('clinic_name', '')]);
  const texto = archivoBanco(f, datos, { fecha: hoyRD(), referencia: per.tipo === 'quincena' ? `Nomina ${per.quincena}` : per.tipo === 'liquidacion' ? `Liquidacion ${per.quincena}` : `${per.tipo === 'regalia' ? 'Regalia' : 'Bonificacion'} ${per.anio}`, rnc, empresa });
  const total = datos.reduce((s, d) => s + d.monto, 0);
  const banco = cfg.banco === 'propio' ? f.nombre : NOMBRE_BANCO[cfg.banco];
  await registrarLog(
    q.uid,
    'exportar_banco_nomina',
    'nomina',
    `Bajó el archivo de ${banco} de la ${nombrePeriodo(per.tipo, per.quincena, per.anio, per.etiqueta)} (${datos.length} transferencias, RD$ ${total.toFixed(2)})`,
    p,
    { referencia: id, estricto: true },
  );
  const nombre = `nomina-${banco.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${per.tipo === 'quincena' ? per.quincena : `${per.tipo}-${per.tipo === 'liquidacion' ? id : per.anio}`}.${f.extension}`;
  return new Response(texto, {
    headers: {
      'Content-Type': `${f.extension === 'csv' ? 'text/csv' : 'text/plain'}; charset=utf-8`,
      'Cache-Control': 'no-store, private',
      'Content-Disposition': `attachment; filename="${nombre}"`,
    },
  });
}
