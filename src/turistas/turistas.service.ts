import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { extname } from 'path';
import { TuristasDriveService } from './turistas-drive.service';
import { BuscarTuristasDto, CreateTuristaDto, InformeTuristaDto } from './turistas.dto';
import { TURISTA_MODEL } from './turistas.schema';

export function edadAlHecho(nacimiento?: string, hecho?: string): number | null {
  if (!nacimiento || !hecho) return null;
  if (nacimiento > hecho) throw new BadRequestException('La fecha de nacimiento no puede ser posterior al hecho.');
  const [a, m, d] = nacimiento.split('-').map(Number);
  const [ha, hm, hd] = hecho.split('-').map(Number);
  const edad = ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
  if (edad > 130) throw new BadRequestException('Revisa la fecha de nacimiento.');
  return edad;
}

@Injectable()
export class TuristasService {
  constructor(@InjectModel(TURISTA_MODEL) private readonly casos: Model<any>, private readonly drive: TuristasDriveService) {}

  private propietario(id: unknown): string {
    if (!id) throw new UnauthorizedException();
    return String(id);
  }
  private numero(valor: string): string { return valor.trim().toUpperCase(); }

  private validarInforme(dto: InformeTuristaDto) {
    if (dto.fechaRecibido < dto.fechaOficio) throw new BadRequestException('La fecha de recibido no puede ser anterior al oficio.');
    if (dto.fechaOficio < dto.requerimiento.fecha) throw new BadRequestException('El oficio no puede ser anterior a su requerimiento.');
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    if (dto.fechaRecibido > hoy) throw new BadRequestException('La fecha de recibido no puede estar en el futuro.');
  }

  private validarArchivo(file?: Express.Multer.File) {
    if (!file?.buffer?.length) throw new BadRequestException('Adjunta el informe con sello de recibido (PDF, JPG o PNG).');
    const b = file.buffer;
    const extension = extname(file.originalname).toLowerCase();
    const pdf = file.mimetype === 'application/pdf' && extension === '.pdf' && b.subarray(0, 5).toString() === '%PDF-';
    const png = file.mimetype === 'image/png' && extension === '.png' && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    const jpg = file.mimetype === 'image/jpeg' && ['.jpg', '.jpeg'].includes(extension) && b[0] === 255 && b[1] === 216 && b[2] === 255;
    if ((!pdf && !png && !jpg) || b.length > 15 * 1024 * 1024) throw new BadRequestException('El archivo debe ser PDF, JPG o PNG y pesar como máximo 15 MB.');
  }

  private async informe(dto: InformeTuristaDto, tipo: string, file: Express.Multer.File, numeroDeic: string) {
    const parteNombre = (valor: string) => this.numero(valor)
      .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '-')
      .replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^[.\s-]+|[.\s-]+$/g, '') || 'SIN-NUMERO';
    const originalname = `${parteNombre(numeroDeic)}_OFICIO-${parteNombre(dto.numeroOficio)}${extname(file.originalname).toLowerCase()}`;
    const archivoUrl = await this.drive.uploadFile({ ...file, originalname });
    return { ...dto, numeroOficio: this.numero(dto.numeroOficio), tipo, archivoUrl, registradoEn: new Date() };
  }

  async crear(usuario: unknown, dto: CreateTuristaDto, file: Express.Multer.File) {
    const propietario = this.propietario(usuario);
    this.validarArchivo(file);
    this.validarInforme(dto.informeInicial);
    if ((dto.hecho.latitud == null) !== (dto.hecho.longitud == null)) throw new BadRequestException('Completa ambas coordenadas o deja ambas vacías.');
    if (dto.hecho.fecha && dto.hecho.fecha > dto.informeInicial.fechaOficio) throw new BadRequestException('La fecha del hecho no puede ser posterior al informe inicial.');
    for (const persona of dto.sindicados) {
      if (persona.identificacion === 'Identificado' && !persona.nombre) throw new BadRequestException('Indica el nombre de los sindicados identificados.');
      if (persona.identificacion !== 'Identificado' && !persona.descripcionFisica) throw new BadRequestException('Registra una descripción de los sindicados sin identificar.');
      edadAlHecho(persona.fechaNacimiento, dto.hecho.fecha || dto.informeInicial.fechaOficio);
    }
    const victimas = dto.victimas.map(v => {
      if (v.numeroDocumento && !v.tipoDocumento) throw new BadRequestException('Selecciona el tipo de documento de la víctima.');
      edadAlHecho(v.fechaNacimiento, dto.hecho.fecha || dto.informeInicial.fechaOficio);
      return { ...v, edadAlHecho: edadAlHecho(v.fechaNacimiento, dto.hecho.fecha) };
    });
    const numeroDeic = this.numero(dto.numeroDeic);
    if (await this.casos.exists({ propietario, numeroDeic })) throw new ConflictException('Ya registraste un caso con ese número DEIC.');
    const inicial = await this.informe(dto.informeInicial, 'Inicial', file, numeroDeic);
    try {
      return await this.casos.create({ propietario, numeroDeic, numeroMp: this.numero(dto.numeroMp),
        victimas, hecho: dto.hecho, sindicados: dto.sindicados,
        estadoInvestigacion: dto.informeInicial.estadoInvestigacion, informes: [inicial] });
    } catch (error) {
      if (error.code === 11000) throw new ConflictException('Ya registraste un caso con ese número DEIC.');
      throw error;
    }
  }

  async listar(usuario: unknown, filtro: BuscarTuristasDto) {
    const query: any = { propietario: this.propietario(usuario) };
    if (filtro.numeroDeic) query.numeroDeic = this.numero(filtro.numeroDeic);
    if (filtro.numeroMp) query.numeroMp = this.numero(filtro.numeroMp);
    const casos = await this.casos.find(query).select('numeroDeic numeroMp estadoInvestigacion hecho.delitos hecho.fecha hecho.departamento victimas.nacionalidad informes.numeroOficio informes.tipo informes.fechaRecibido createdAt').sort({ createdAt: -1 }).lean().exec();
    return casos.map(caso => ({ ...caso, tipo: 'Turistas' }));
  }

  async buscar(usuario: unknown, criterio: string, termino: string) {
    const query: any = { propietario: this.propietario(usuario) };
    const valor = termino?.trim();
    if (!valor || valor.length > 250) throw new BadRequestException('Escribe un término de búsqueda de hasta 250 caracteres.');
    const literal = valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = { $regex: literal, $options: 'i' };
    if (criterio === 'numeroDeic' || criterio === 'numeroMp') query[criterio] = this.numero(valor);
    else if (criterio === 'numeroOficio') query['informes.numeroOficio'] = this.numero(valor);
    else if (criterio === 'nombre') query.$or = [{ 'victimas.nombre': regex }, { 'sindicados.nombre': regex }, { 'sindicados.alias': regex }];
    else if (criterio === 'documento') query.$or = [{ 'victimas.numeroDocumento': regex }, { 'sindicados.numeroDocumento': regex }];
    else throw new BadRequestException('Criterio de búsqueda no válido.');
    const casos = await this.casos.find(query).sort({ createdAt: -1 }).lean().exec();
    return casos.map(caso => ({ ...caso, tipo: 'Turistas' }));
  }

  async buscarFiltrados(usuario: unknown, filtros: { estado?: string }) {
    const query: any = { propietario: this.propietario(usuario) };
    if (filtros.estado) query.estadoInvestigacion = filtros.estado;
    const casos = await this.casos.find(query).sort({ createdAt: -1 }).lean().exec();
    return casos.map(caso => ({ ...caso, tipo: 'Turistas' }));
  }

  async obtener(usuario: unknown, id: string) {
    const propietario = this.propietario(usuario);
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Expediente no encontrado.');
    const caso = await this.casos.findOne({ _id: id, propietario }).lean().exec();
    if (!caso) throw new NotFoundException('Expediente no encontrado.');
    return { ...caso, tipo: 'Turistas' };
  }

  async agregarInforme(usuario: unknown, id: string, dto: InformeTuristaDto, file: Express.Multer.File) {
    const caso = await this.obtener(usuario, id);
    this.validarArchivo(file);
    this.validarInforme(dto);
    const numeroOficio = this.numero(dto.numeroOficio);
    if ((caso as any).informes.some(informe => informe.numeroOficio === numeroOficio)) throw new ConflictException('Ese número de oficio ya está registrado en este expediente.');
    const informe = await this.informe(dto, 'Seguimiento', file, (caso as any).numeroDeic);
    const actualizado = await this.casos.findOneAndUpdate({ _id: id, propietario: this.propietario(usuario), 'informes.numeroOficio': { $ne: numeroOficio } },
      { $push: { informes: informe }, $set: { estadoInvestigacion: dto.estadoInvestigacion }, $inc: { __v: 1 } }, { new: true, runValidators: true }).exec();
    if (!actualizado) throw new ConflictException('El oficio ya fue registrado. Actualiza el expediente antes de continuar.');
    return actualizado;
  }
}
