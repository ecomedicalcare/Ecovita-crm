import { DataTypes, Model, type InferAttributes, type InferCreationAttributes, type Sequelize, type CreationOptional } from 'sequelize';

/**
 * Tabla NUEVA `jwt_sesiones` (ver sql/001-jwt-sesiones.sql): un registro por refresh token emitido.
 * Permite cerrar sesión de verdad, rotar el refresh token y detectar su reutilización.
 */
export class JwtSesion extends Model<InferAttributes<JwtSesion>, InferCreationAttributes<JwtSesion>> {
  declare id: CreationOptional<number>;
  declare adminUserId: number;
  declare jtiHash: string;
  declare familia: string;
  declare expiraEn: Date;
  declare revocadoEn: Date | null;
  declare ip: string | null;
  declare userAgent: string | null;
  declare creadoEn: CreationOptional<Date>;
}

export function initJwtSesion(sequelize: Sequelize) {
  JwtSesion.init(
    {
      id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
      adminUserId: { type: DataTypes.INTEGER, allowNull: false, field: 'admin_user_id' },
      jtiHash: { type: DataTypes.CHAR(64), allowNull: false, field: 'jti_hash' },
      familia: { type: DataTypes.CHAR(36), allowNull: false },
      expiraEn: { type: DataTypes.DATE, allowNull: false, field: 'expira_en' },
      revocadoEn: { type: DataTypes.DATE, field: 'revocado_en' },
      ip: DataTypes.STRING(45),
      userAgent: { type: DataTypes.STRING(255), field: 'user_agent' },
      creadoEn: { type: DataTypes.DATE, field: 'creado_en', defaultValue: DataTypes.NOW },
    },
    { sequelize, tableName: 'jwt_sesiones', modelName: 'JwtSesion' },
  );
}
