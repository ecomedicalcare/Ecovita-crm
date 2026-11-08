import { DataTypes, Model, type InferAttributes, type InferCreationAttributes, type Sequelize } from 'sequelize';

/** Tabla existente `admin_users` del CRM PHP. Solo se mapean las columnas que usa la API. */
export class AdminUser extends Model<InferAttributes<AdminUser>, InferCreationAttributes<AdminUser>> {
  declare id: number;
  declare username: string;
  declare email: string;
  declare password: string;
  declare nombreCompleto: string;
  declare rol: string;
  declare isActive: number;
  declare intentosFallidos: number;
  declare bloqueadoHasta: Date | null;
  declare twoFactorEnabled: number;
  declare requiereCambioPassword: number;
}

export function initAdminUser(sequelize: Sequelize) {
  AdminUser.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      username: { type: DataTypes.STRING(190), allowNull: false },
      email: { type: DataTypes.STRING(190), allowNull: false },
      password: { type: DataTypes.STRING(255), allowNull: false },
      nombreCompleto: { type: DataTypes.STRING(190), field: 'nombre_completo' },
      rol: { type: DataTypes.STRING(50) },
      isActive: { type: DataTypes.TINYINT, field: 'is_active' },
      intentosFallidos: { type: DataTypes.INTEGER, field: 'intentos_fallidos' },
      bloqueadoHasta: { type: DataTypes.DATE, field: 'bloqueado_hasta' },
      twoFactorEnabled: { type: DataTypes.TINYINT, field: 'two_factor_enabled' },
      requiereCambioPassword: { type: DataTypes.TINYINT, field: 'requiere_cambio_password' },
    },
    { sequelize, tableName: 'admin_users', modelName: 'AdminUser' },
  );
}
