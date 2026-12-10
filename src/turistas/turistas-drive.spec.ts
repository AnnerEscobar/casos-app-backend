import { GoogleDriveService } from 'nestjs-googledrive-upload';
import { TuristasDriveService } from './turistas-drive.service';

jest.mock('nestjs-googledrive-upload', () => ({ GoogleDriveService: jest.fn().mockImplementation(() => ({ uploadImage: jest.fn().mockResolvedValue('https://drive.google.com/archivo-turistas') })) }));

describe('Carpetas independientes de Turistas y Niñez', () => {
  const original = process.env.GOOGLE_DRIVE_TURISTAS_FOLDER_ID;
  const credenciales: any = { client_email: 'app@example.test' };
  const archivo = { originalname: 'DEIC-1_OFICIO-1.pdf' } as Express.Multer.File;
  const constructor = GoogleDriveService as jest.Mock;
  beforeEach(() => { constructor.mockClear(); delete process.env.GOOGLE_DRIVE_TURISTAS_FOLDER_ID; });
  afterAll(() => {
    if (original === undefined) delete process.env.GOOGLE_DRIVE_TURISTAS_FOLDER_ID;
    else process.env.GOOGLE_DRIVE_TURISTAS_FOLDER_ID = original;
  });

  it('envía informes y seguimientos a la carpeta nueva sin modificar la configuración de Niñez', async () => {
    process.env.GOOGLE_DRIVE_TURISTAS_FOLDER_ID = 'CARPETA-TURISTAS';
    const service = new TuristasDriveService(credenciales, 'CARPETA-NINEZ');
    await expect(service.uploadFile(archivo)).resolves.toBe('https://drive.google.com/archivo-turistas');
    await service.uploadFile({ ...archivo, originalname: 'DEIC-1_OFICIO-2.pdf' });
    expect(constructor).toHaveBeenCalledTimes(1);
    expect(constructor).toHaveBeenCalledWith(credenciales, 'CARPETA-TURISTAS');
    const cliente = constructor.mock.results[0].value;
    expect(cliente.uploadImage).toHaveBeenCalledTimes(2);
    expect(cliente.uploadImage).toHaveBeenLastCalledWith({ ...archivo, originalname: 'DEIC-1_OFICIO-2.pdf' });
  });

  it.each([undefined, 'CARPETA-NINEZ', 'https://drive.google.com/una-carpeta'])('no usa Niñez como alternativa ante una carpeta ausente o inválida: %s', async carpeta => {
    if (carpeta !== undefined) process.env.GOOGLE_DRIVE_TURISTAS_FOLDER_ID = carpeta;
    const service = new TuristasDriveService(credenciales, 'CARPETA-NINEZ');
    await expect(service.uploadFile(archivo)).rejects.toThrow('No se guardó el archivo');
    expect(constructor).not.toHaveBeenCalled();
  });

  it('informa un problema de permisos sin reenviar el archivo a la carpeta antigua', async () => {
    process.env.GOOGLE_DRIVE_TURISTAS_FOLDER_ID = 'CARPETA-TURISTAS';
    const service = new TuristasDriveService(credenciales, 'CARPETA-NINEZ');
    await service.uploadFile(archivo);
    constructor.mock.results[0].value.uploadImage.mockRejectedValue(new Error('Forbidden'));
    await expect(service.uploadFile(archivo)).rejects.toThrow('Verifica que la app tenga acceso');
    expect(constructor).toHaveBeenCalledTimes(1);
  });
});
