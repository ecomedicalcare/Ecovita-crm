#!/usr/bin/env node
// Abre un respaldo de Ecognia (res-1, guía: docs/restaurar-respaldo.md).
//   node tools/restaurar-respaldo.mjs ARCHIVO.eco              comprueba que abre, que no está dañado y qué trae
//   node tools/restaurar-respaldo.mjs ARCHIVO.eco --restaurar  lo mete en la base VACÍA de PGHOST/PGDATABASE/PGUSER…
//   node tools/restaurar-respaldo.mjs CARPETA --archivos DESTINO   devuelve a DESTINO las imágenes, PDF y demás archivos de la
//                                                              carpeta «archivos» bajada de OneDrive (res-2), sin pisar nada
// La clave de recuperación se pide por el teclado (o CLAVE_RECUPERACION, para la prueba automática): nunca como argumento,
// porque quedaría en el historial de la terminal. Se niega a escribir en una base que ya tenga tablas.
import fs from 'node:fs';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { devolver } from './respaldos/archivos.mjs';
import { leerClave, recorrer } from './respaldos/sobre.mjs';
import { restaurar } from './respaldos/restaurar.mjs';

const ruta = process.argv[2], meter = process.argv.includes('--restaurar');
const archivos = process.argv.indexOf('--archivos'), destino = archivos > 0 ? process.argv[archivos + 1] : null;
try {
  if (!ruta || !fs.existsSync(ruta)) throw new Error('Uso: node tools/restaurar-respaldo.mjs ARCHIVO.eco [--restaurar]  ·  CARPETA --archivos DESTINO');
  if (archivos > 0 && !destino) throw new Error('Falta la carpeta de destino después de --archivos.');
  let texto = process.env.CLAVE_RECUPERACION;
  if (!texto) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    texto = await rl.question('Clave de recuperación: ');
    rl.close();
  }
  const privada = leerClave(texto);
  let fin;
  if (destino) {
    const r = await devolver({ origen: ruta, destino, privada, avisar: console.error });
    console.log(`${r.fallidos ? '!' : '✓'} ${r.devueltos} archivos devueltos, ${r.estaban} ya estaban y ${r.fallidos} no se pudieron abrir.`);
    if (r.fallidos) process.exitCode = 1;
  } else if (meter) {
    if (!process.env.PGDATABASE) throw new Error('Falta la base destino: PGHOST, PGPORT, PGDATABASE, PGUSER y PGPASSWORD.');
    const { default: pg } = await import('pg');
    const db = new pg.Client(process.env.PGSSL ? { ssl: { rejectUnauthorized: false } } : {});
    await db.connect();
    try {
      fin = await restaurar({ db, ruta, privada, carpetaSql: fileURLToPath(new URL('../sql/pg', import.meta.url)), avisar: console.log });
    } finally {
      await db.end();
    }
    console.log(`✓ Restaurado en ${process.env.PGDATABASE}: ${fin.tablas} tablas y ${fin.filas} filas, iguales a las del respaldo.`);
  } else {
    fin = await recorrer(ruta, privada, async (v) => { if (v?.ecognia) console.log(`Respaldo del ${v.creado}, con ${v.migraciones.length} migraciones.`); });
    console.log(`✓ Abre bien: ${fin.tablas} tablas y ${fin.filas} filas. Para meterlo en una base vacía: --restaurar`);
  }
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
