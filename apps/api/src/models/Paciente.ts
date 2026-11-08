import { DataTypes, Model, type InferAttributes, type InferCreationAttributes, type Sequelize, type CreationOptional } from 'sequelize';

/** Tabla existente `pacientes`. */
export class Paciente extends Model<InferAttributes<Paciente>, InferCreationAttributes<Paciente>> {
  declare id: CreationOptional<number>;
  declare codigo: string | null;
  declare nombre: string;
  declare apellido: string;
  declare sexo: string | null;
  declare cedula: string | null;
  declare pasaporte: string | null;
  declare fechaNacimiento: string | null;
  declare nacionalidad: string | null;
  declare telefono: string | null;
  declare telefono2: string | null;
  declare email: string | null;
  declare direccion: string | null;
  declare empresaId: number | null;
  declare activo: CreationOptional<number>;
}

export function initPaciente(sequelize: Sequelize) {
  Paciente.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      codigo: DataTypes.STRING(30),
      nombre: { type: DataTypes.STRING(120), allowNull: false },
      apellido: { type: DataTypes.STRING(120), allowNull: false },
      sexo: DataTypes.STRING(10),
      cedula: DataTypes.STRING(30),
      pasaporte: DataTypes.STRING(30),
      fechaNacimiento: { type: DataTypes.DATEONLY, field: 'fecha_nacimiento' },
      nacionalidad: DataTypes.STRING(60),
      telefono: DataTypes.STRING(30),
      telefono2: DataTypes.STRING(30),
      email: DataTypes.STRING(190),
      direccion: DataTypes.TEXT,
      empresaId: { type: DataTypes.INTEGER, field: 'empresa_id' },
      activo: { type: DataTypes.TINYINT, defaultValue: 1 },
    },
    { sequelize, tableName: 'pacientes', modelName: 'Paciente' },
  );
}
