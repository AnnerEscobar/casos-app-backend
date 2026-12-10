import { Body, Controller, Get, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/Guards/jwt-auth.guard';
import { BuscarTuristasDto, RegistroTuristaBody, SeguimientoTuristaBody } from './turistas.dto';
import { TuristasService } from './turistas.service';

const archivo = FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 15 * 1024 * 1024, files: 1 } });

@UseGuards(JwtAuthGuard)
@Controller('turistas')
export class TuristasController {
  constructor(private readonly servicio: TuristasService) {}

  @Get()
  listar(@Req() req, @Query() filtro: BuscarTuristasDto) { return this.servicio.listar(req.user.userId, filtro); }

  @Get(':id')
  obtener(@Req() req, @Param('id') id: string) { return this.servicio.obtener(req.user.userId, id); }

  @Post()
  @UseInterceptors(archivo)
  crear(@Req() req, @Body() body: RegistroTuristaBody, @UploadedFile() file: Express.Multer.File) {
    return this.servicio.crear(req.user.userId, body.datos, file);
  }

  @Post(':id/informes')
  @UseInterceptors(archivo)
  agregar(@Req() req, @Param('id') id: string, @Body() body: SeguimientoTuristaBody, @UploadedFile() file: Express.Multer.File) {
    return this.servicio.agregarInforme(req.user.userId, id, body.datos, file);
  }
}
