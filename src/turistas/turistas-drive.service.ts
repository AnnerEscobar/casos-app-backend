import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { GoogleDriveConfig, GoogleDriveService } from 'nestjs-googledrive-upload';

@Injectable()
export class TuristasDriveService {
  private cliente?: GoogleDriveService;
  private carpetaCliente?: string;

  constructor(@Inject('CONFIG') private readonly credenciales: GoogleDriveConfig,
    @Inject('FOLDERID') private readonly carpetaNinez: string) {}

  async uploadFile(file: Express.Multer.File): Promise<string> {
    const carpeta = process.env.GOOGLE_DRIVE_TURISTAS_FOLDER_ID?.trim();
    if (!carpeta || !/^[a-zA-Z0-9_-]+$/.test(carpeta) || carpeta === this.carpetaNinez) {
      throw new ServiceUnavailableException('La carpeta independiente de Turistas no está configurada. No se guardó el archivo.');
    }
    try {
      if (!this.cliente || this.carpetaCliente !== carpeta) {
        this.cliente = new GoogleDriveService(this.credenciales, carpeta);
        this.carpetaCliente = carpeta;
      }
      return await this.cliente.uploadImage(file);
    } catch {
      throw new ServiceUnavailableException('No se pudo guardar el informe en la carpeta de Turistas. Verifica que la app tenga acceso a esa carpeta e intenta nuevamente.');
    }
  }
}
