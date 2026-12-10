import { Schema } from 'mongoose';

const text = { type: String, trim: true };
const requiredText = { ...text, required: true };
const requerimiento = new Schema({ numero: requiredText, fecha: requiredText }, { _id: false });
const victima = new Schema({
  nombre: requiredText, nacionalidad: requiredText, fechaNacimiento: text,
  edadAlHecho: { type: Number, min: 0, max: 130, default: null },
  sexo: text, paisOrigen: text, paisResidencia: text, direccionResidencia: text,
  telefono: text, tipoDocumento: text, numeroDocumento: text, paisEmisor: text,
  correo: text, hospedaje: text, fechaSalida: text, idioma: text, requiereInterprete: Boolean
}, { _id: false });
const vehiculo = new Schema({ placa: text, tipo: text, marca: text, linea: text, color: text }, { _id: false });
const sindicado = new Schema({
  identificacion: { type: String, enum: ['Identificado', 'Parcialmente identificado', 'Desconocido'], required: true },
  nombre: text, alias: text, sexo: text, fechaNacimiento: text, edadEstimada: Number,
  nacionalidad: text, tipoDocumento: text, numeroDocumento: text, direccion: text,
  ocupacion: text, relacionVictima: text, descripcionFisica: text, senasParticulares: text,
  participacion: text, fuenteInformacion: text, vehiculo: { type: vehiculo }
}, { _id: false });
const bien = new Schema({ descripcion: requiredText, cantidad: Number, valorEstimado: Number, moneda: text, recuperacion: text }, { _id: false });
const hecho = new Schema({
  delitos: { type: [String], required: true }, fecha: text, fechaAproximada: Boolean,
  hora: text, horaAproximada: Boolean, departamento: requiredText, municipio: requiredText,
  zona: text, direccion: requiredText, referencia: text, latitud: Number, longitud: Number,
  resena: requiredText, modusOperandi: text, bienes: { type: [bien], default: [] }
}, { _id: false });
const informe = new Schema({
  tipo: { type: String, enum: ['Inicial', 'Seguimiento'], required: true },
  requerimiento: { type: requerimiento, required: true }, numeroOficio: requiredText,
  fechaOficio: requiredText, fechaRecibido: requiredText, diligencias: requiredText,
  estadoInvestigacion: requiredText, archivoUrl: requiredText,
  registradoEn: { type: Date, default: Date.now }
});

export const TURISTA_MODEL = 'CasoTurista';
export const TuristaSchema = new Schema({
  propietario: { type: String, required: true, immutable: true, select: false },
  numeroDeic: { ...requiredText, immutable: true }, numeroMp: { ...requiredText, immutable: true },
  victimas: { type: [victima], required: true }, hecho: { type: hecho, required: true },
  sindicados: { type: [sindicado], default: [] },
  estadoInvestigacion: requiredText, informes: { type: [informe], required: true }
}, { collection: 'casos_turistas', timestamps: true, optimisticConcurrency: true });

TuristaSchema.index({ propietario: 1, numeroDeic: 1 }, { unique: true });
TuristaSchema.index({ propietario: 1, numeroMp: 1 });
