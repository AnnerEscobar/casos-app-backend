import { BadRequestException } from '@nestjs/common';
import { plainToInstance, Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDefined, IsEmail, IsIn, IsInt, IsISO8601, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';

const trim = ({ value }) => typeof value === 'string' ? value.trim() : value;
const optional = ({ value }) => typeof value === 'string' ? value.trim() || undefined : value;
// Compatibilidad con formularios ya abiertos: convierte únicamente cadenas decimales.
const numeric = ({ value }) => {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text) return undefined;
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text) ? Number(text) : value;
};

export class RequerimientoTuristaDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(150) numero: string;
  @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) fecha: string;
}

export class InformeTuristaDto {
  @IsDefined() @ValidateNested() @Type(() => RequerimientoTuristaDto) requerimiento: RequerimientoTuristaDto;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(150) numeroOficio: string;
  @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) fechaOficio: string;
  @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) fechaRecibido: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(20000) diligencias: string;
  @Transform(trim) @IsString() @IsIn(['En investigación', 'Informado', 'Concluido', 'Desestimado']) estadoInvestigacion: string;
}

export class VictimaTuristaDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(250) nombre: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(100) nacionalidad: string;
  @Transform(optional) @IsOptional() @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) fechaNacimiento?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(50) sexo?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) paisOrigen?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) paisResidencia?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(1000) direccionResidencia?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) telefono?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) tipoDocumento?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(150) numeroDocumento?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) paisEmisor?: string;
  @Transform(optional) @IsOptional() @IsEmail() @MaxLength(250) correo?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(1000) hospedaje?: string;
  @Transform(optional) @IsOptional() @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) fechaSalida?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) idioma?: string;
  @IsOptional() @IsBoolean() requiereInterprete?: boolean;
}

export class VehiculoTuristaDto {
  @Transform(optional) @IsOptional() @IsString() @MaxLength(50) placa?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) tipo?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) marca?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) linea?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) color?: string;
}

export class SindicadoTuristaDto {
  @IsIn(['Identificado', 'Parcialmente identificado', 'Desconocido']) identificacion: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(250) nombre?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(250) alias?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(50) sexo?: string;
  @Transform(optional) @IsOptional() @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) fechaNacimiento?: string;
  @Transform(numeric) @IsOptional() @IsInt() @Min(0) @Max(130) edadEstimada?: number;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) nacionalidad?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(100) tipoDocumento?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(150) numeroDocumento?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(1000) direccion?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(150) ocupacion?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(200) relacionVictima?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(4000) descripcionFisica?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(2000) senasParticulares?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(4000) participacion?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(1000) fuenteInformacion?: string;
  @IsOptional() @ValidateNested() @Type(() => VehiculoTuristaDto) vehiculo?: VehiculoTuristaDto;
}

export class BienTuristaDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(1000) descripcion: string;
  @Transform(numeric) @IsInt() @Min(1) @Max(1000000) cantidad: number;
  @Transform(numeric) @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) valorEstimado?: number;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(20) moneda?: string;
  @IsIn(['No recuperado', 'Recuperación parcial', 'Recuperado']) recuperacion: string;
}

export class HechoTuristaDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @Transform(({ value }) => Array.isArray(value) ? value.map(v => typeof v === 'string' ? v.trim() : v) : value) @IsString({ each: true }) @IsNotEmpty({ each: true }) @MaxLength(1000, { each: true }) delitos: string[];
  @Transform(optional) @IsOptional() @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) fecha?: string;
  @IsBoolean() fechaAproximada: boolean;
  @Transform(optional) @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) hora?: string;
  @IsBoolean() horaAproximada: boolean;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(100) departamento: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(100) municipio: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(50) zona?: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(1500) direccion: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(1500) referencia?: string;
  @Transform(numeric) @IsOptional() @IsNumber() @Min(-90) @Max(90) latitud?: number;
  @Transform(numeric) @IsOptional() @IsNumber() @Min(-180) @Max(180) longitud?: number;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(20000) resena: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(10000) modusOperandi?: string;
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => BienTuristaDto) bienes: BienTuristaDto[];
}

export class CreateTuristaDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(150) numeroDeic: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(150) numeroMp: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => VictimaTuristaDto) victimas: VictimaTuristaDto[];
  @IsDefined() @ValidateNested() @Type(() => HechoTuristaDto) hecho: HechoTuristaDto;
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => SindicadoTuristaDto) sindicados: SindicadoTuristaDto[];
  @IsDefined() @ValidateNested() @Type(() => InformeTuristaDto) informeInicial: InformeTuristaDto;
}

function parseJson<T>(value: unknown, tipo: new () => T): T {
  try {
    const datos = typeof value === 'string' ? JSON.parse(value) : value;
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Error();
    return plainToInstance(tipo, datos);
  } catch {
    throw new BadRequestException('Los datos del formulario no son válidos.');
  }
}

export class RegistroTuristaBody {
  @IsDefined() @Transform(({ value }) => parseJson(value, CreateTuristaDto)) @ValidateNested() datos: CreateTuristaDto;
}
export class SeguimientoTuristaBody {
  @IsDefined() @Transform(({ value }) => parseJson(value, InformeTuristaDto)) @ValidateNested() datos: InformeTuristaDto;
}
export class BuscarTuristasDto {
  @Transform(optional) @IsOptional() @IsString() @MaxLength(150) numeroDeic?: string;
  @Transform(optional) @IsOptional() @IsString() @MaxLength(150) numeroMp?: string;
}
