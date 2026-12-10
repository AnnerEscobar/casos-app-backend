import { BadRequestException, Controller, Get, Post, Body, Param, Delete, Query, NotFoundException, Req, Res, UseGuards } from '@nestjs/common';
import { BusquedasService } from './busquedas.service';
import { CreateBusquedaDto } from './dto/create-busqueda.dto';
import { Response } from 'express'; // Importar Response desde express
import { JwtAuthGuard } from '../auth/Guards/jwt-auth.guard';
import { TuristasService } from '../turistas/turistas.service';

@UseGuards(JwtAuthGuard)
@Controller('busquedas')
export class BusquedasController {
  constructor(private readonly busquedasService: BusquedasService, private readonly turistas: TuristasService) { }

  private async combinar(consulta: Promise<any[]>, usuario: unknown, criterio: string, termino: string) {
    const [ninez, turistas] = await Promise.all([consulta, this.turistas.buscar(usuario, criterio, termino)]);
    return [...ninez, ...turistas];
  }

  @Get('por-expedienteMp')
  async buscarPorExpedienteMP(@Query('numeroMp') numeroMp: string, @Req() req) {
    if (!numeroMp) {
      throw new NotFoundException('El número de expediente MP es requerido.');
    }
    return this.combinar(this.busquedasService.buscarPorExpedienteMP(numeroMp.trim().toUpperCase()), req.user.userId, 'numeroMp', numeroMp);
  }

  @Get('por-numero-deic')
  async buscarPorNumeroDeic(@Query('numeroDeic') numeroDeic: string, @Req() req) {
    if (!numeroDeic) {
      throw new NotFoundException('El número DEIC es requerido.');
    }
    return this.combinar(this.busquedasService.buscarPorNumeroDeic(numeroDeic.trim().toUpperCase()), req.user.userId, 'numeroDeic', numeroDeic);
  }

  @Get('por-numero-alerta')
  async buscarPorNumeroAlerta(@Query('numeroAlerta') numeroAlerta: string) {
    if (!numeroAlerta) {
      throw new NotFoundException('El número de alerta es requerido.');
    }
    return this.busquedasService.buscarPorAlertaAlbaKeneth(numeroAlerta);
  }

  @Get('por-nombre') // Ruta relativa: /busquedas/por-nombre
  async buscarPorNombre(@Query('nombre') nombre: string, @Req() req) {
    if (!nombre) {
      throw new NotFoundException('El nombre es requerido.');
    }
    return this.combinar(this.busquedasService.buscarPorNombre(nombre.trim()), req.user.userId, 'nombre', nombre);
  }

  @Get('por-cui')
  async buscarPorCUI(@Query('cui') cui: string, @Req() req) {
    if (!cui) {
      throw new NotFoundException('El CUI/DPI es requerido.');
    }
    return this.combinar(this.busquedasService.buscarPorCUI(cui.trim()), req.user.userId, 'documento', cui);
  }

  @Get('por-oficio')
  buscarPorOficio(@Query('numeroOficio') numeroOficio: string, @Req() req) {
    return this.turistas.buscar(req.user.userId, 'numeroOficio', numeroOficio);
  }

  @Get('buscar')
  async buscar(@Query() filtros: any, @Req() req) {
    const tipos = ['Alerta Alba-Keneth', 'Maltrato', 'Conflicto'];
    if (filtros.tipoCaso && ![...tipos, 'Turistas'].includes(filtros.tipoCaso)) throw new BadRequestException('Tipo de caso no válido.');
    const convertir = (valor: string, ultimo: boolean) => /^\d{4}-\d{2}-\d{2}$/.test(valor) ? new Date(`${valor}T${ultimo ? '23:59:59.999' : '00:00:00'}-06:00`) : new Date(valor);
    const inicio = filtros.fechaInicio ? convertir(filtros.fechaInicio, false) : null;
    const fin = filtros.fechaFin ? convertir(filtros.fechaFin, true) : null;
    if (inicio && isNaN(inicio.getTime()) || fin && isNaN(fin.getTime()) || inicio && fin && inicio > fin) throw new BadRequestException('Revisa el rango de fechas.');
    const consultas = tipos.filter(tipo => !filtros.tipoCaso || filtros.tipoCaso === tipo)
      .map(tipoCaso => this.busquedasService.buscarCasosFiltrados({ ...filtros, tipoCaso, fechaInicio: undefined, fechaFin: undefined }));
    if (!filtros.tipoCaso || filtros.tipoCaso === 'Turistas') consultas.push(this.turistas.buscarFiltrados(req.user.userId, filtros));
    const resultados = (await Promise.all(consultas)).flat();
    return resultados.filter(caso => {
      const fecha = new Date(caso.createdAt);
      return (!filtros.estado || caso.estadoInvestigacion === filtros.estado) && (!inicio || fecha >= inicio) && (!fin || fecha <= fin);
    });
  }

  @Get('estadisticas-mensuales')
  obtenerEstadisticasMensuales() {
    return this.busquedasService.obtenerEstadisticasMensuales();
  }













  @Post()
  create(@Body() createBusquedaDto: CreateBusquedaDto) {
    return this.busquedasService.create(createBusquedaDto);
  }

  @Get()
  findAll() {
    return this.busquedasService.findAll();
  }


  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.busquedasService.remove(+id);
  }
}
