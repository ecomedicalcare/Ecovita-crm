import { Sequelize } from 'sequelize';
import mysql2 from 'mysql2';
import { env } from './env';

declare global {
  // Reutiliza la conexión entre recargas de `next dev`.
  var __sequelize: Sequelize | undefined;
}

export function sequelize(): Sequelize {
  if (!globalThis.__sequelize) {
    const e = env();
    globalThis.__sequelize = new Sequelize(e.DB_NAME, e.DB_USER, e.DB_PASSWORD, {
      host: e.DB_HOST,
      port: e.DB_PORT,
      dialect: 'mysql',
      dialectModule: mysql2,
      timezone: '-04:00', // República Dominicana (sin horario de verano), igual que el CRM PHP
      logging: process.env.NODE_ENV === 'development' ? console.log : false,
      pool: { max: e.DB_POOL_MAX, min: 0, idle: 10_000, acquire: 30_000 },
      define: { freezeTableName: true, underscored: true, timestamps: false },
    });
  }
  return globalThis.__sequelize;
}

/**
 * Fecha como la guarda Sequelize (zona de la conexión, -04:00) para comparar en SQL con columnas que escribió Ecognia
 * (jwt_sesiones…). Las fechas pasadas como `replacements` se formatearían en UTC y no coincidirían.
 */
export const fechaBd = (d: Date) => new Date(d.getTime() - 4 * 3600_000).toISOString().slice(0, 19).replace('T', ' ');
