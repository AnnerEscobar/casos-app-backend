import { ValidationPipe } from '@nestjs/common';
import { TuristasService, edadAlHecho } from './turistas.service';
import { RegistroTuristaBody, SeguimientoTuristaBody } from './turistas.dto';

const informe = () => ({ requerimiento: { numero: 'REQ-1', fecha: '2025-05-01' }, numeroOficio: 'OF-001', fechaOficio: '2025-05-10', fechaRecibido: '2025-05-11', diligencias: 'Entrevistas y revisión de cámaras.', estadoInvestigacion: 'Informado' });
const datos = () => ({ numeroDeic: 'T-2025-1', numeroMp: 'MP-2025-1',
  victimas: [{ nombre: 'Víctima de prueba', nacionalidad: 'Canadiense', fechaNacimiento: '2000-06-15' }],
  hecho: { delitos: ['Robo a turistas'], fecha: '2025-05-01', fechaAproximada: false, horaAproximada: false, departamento: 'Guatemala', municipio: 'Guatemala', direccion: 'Lugar de prueba', resena: 'Descripción de prueba', bienes: [] },
  sindicados: [], informeInicial: informe() });
const file = () => ({ originalname: 'informe.pdf', mimetype: 'application/pdf', buffer: Buffer.from('%PDF-1.7 prueba'), size: 16 } as Express.Multer.File);

describe('Registro personal de turistas', () => {
  let model: any, drive: any, service: TuristasService;
  beforeEach(() => {
    model = { exists: jest.fn().mockResolvedValue(null), create: jest.fn().mockImplementation(async value => value), findOne: jest.fn(), findOneAndUpdate: jest.fn(), find: jest.fn() };
    drive = { uploadFile: jest.fn().mockResolvedValue('https://drive.google.com/file/d/prueba/view') };
    service = new TuristasService(model, drive);
  });

  it('calcula la edad por aniversario a la fecha del hecho, sin zona horaria', () => {
    expect(edadAlHecho('2000-06-15', '2025-06-14')).toBe(24);
    expect(edadAlHecho('2000-06-15', '2025-06-15')).toBe(25);
    expect(edadAlHecho('2025-01-01', '2025-01-01')).toBe(0);
    expect(edadAlHecho('2000-01-01')).toBeNull();
    expect(() => edadAlHecho('2026-01-01', '2025-01-01')).toThrow();
  });

  it('valida JSON multipart y sus objetos anidados; rechaza campos de control enviados por el cliente', async () => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
    const result = await pipe.transform({ datos: JSON.stringify(datos()) }, { type: 'body', metatype: RegistroTuristaBody });
    expect(result.datos.hecho.delitos).toEqual(['Robo a turistas']);
    const invalido: any = datos(); invalido.victimas[0].correo = 'correo-invalido';
    await expect(pipe.transform({ datos: JSON.stringify(invalido) }, { type: 'body', metatype: RegistroTuristaBody })).rejects.toThrow();
    await expect(pipe.transform({ datos: JSON.stringify({ ...datos(), propietario: 'otro' }) }, { type: 'body', metatype: RegistroTuristaBody })).rejects.toThrow();
    await expect(pipe.transform({ datos: '{invalido' }, { type: 'body', metatype: RegistroTuristaBody })).rejects.toThrow();
    await expect(pipe.transform({ datos: JSON.stringify({ ...informe(), numeroDeic: 'CAMBIO' }) }, { type: 'body', metatype: SeguimientoTuristaBody })).rejects.toThrow();
  });

  it('acepta decimales de formularios abiertos y conserva los valores numéricos', async () => {
    const value: any = datos();
    Object.assign(value.hecho, { latitud: '14.733010', longitud: '-91.224522', bienes: [
      { descripcion: 'Efectivo', cantidad: '1', valorEstimado: '150.25', moneda: 'EUR', recuperacion: 'No recuperado' }
    ] });
    value.sindicados = [{ identificacion: 'Desconocido', descripcionFisica: 'Descripción', edadEstimada: '0' }];
    const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
    const result = await pipe.transform({ datos: JSON.stringify(value) }, { type: 'body', metatype: RegistroTuristaBody });
    expect(result.datos.hecho.latitud).toBe(14.733010);
    expect(result.datos.hecho.longitud).toBe(-91.224522);
    expect(result.datos.hecho.bienes[0]).toMatchObject({ cantidad: 1, valorEstimado: 150.25 });
    expect(result.datos.sindicados[0].edadEstimada).toBe(0);
    value.hecho.latitud = ''; value.hecho.longitud = ''; value.hecho.bienes[0].valorEstimado = '';
    const empty = await pipe.transform({ datos: JSON.stringify(value) }, { type: 'body', metatype: RegistroTuristaBody });
    expect(empty.datos.hecho.latitud).toBeUndefined();
    expect(empty.datos.hecho.bienes[0].valorEstimado).toBeUndefined();
  });

  it('rechaza números inválidos y mantiene los límites del registro', async () => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
    for (const invalid of ['texto', '14,73', 'Infinity', '0x10', true, [], {}, '91']) {
      const value: any = datos(); value.hecho.latitud = invalid;
      await expect(pipe.transform({ datos: JSON.stringify(value) }, { type: 'body', metatype: RegistroTuristaBody })).rejects.toThrow();
    }
    for (const invalid of ['-1', '0', '1.5', '']) {
      const value: any = datos(); value.hecho.bienes = [{ descripcion: 'Efectivo', cantidad: invalid, recuperacion: 'No recuperado' }];
      await expect(pipe.transform({ datos: JSON.stringify(value) }, { type: 'body', metatype: RegistroTuristaBody })).rejects.toThrow();
    }
  });

  it('guarda el primer oficio, el requerimiento y la edad; no exige un sindicado ficticio', async () => {
    const caso = await service.crear('usuario-1', datos(), file());
    expect(caso.propietario).toBe('usuario-1');
    expect(caso.victimas[0].edadAlHecho).toBe(24);
    expect(caso.sindicados).toEqual([]);
    expect(caso.informes[0]).toMatchObject({ tipo: 'Inicial', numeroOficio: 'OF-001', requerimiento: { numero: 'REQ-1' } });
    expect(model.exists).toHaveBeenCalledWith({ propietario: 'usuario-1', numeroDeic: 'T-2025-1' });
    expect(drive.uploadFile.mock.calls[0][0].originalname).toBe('T-2025-1_OFICIO-OF-001.pdf');
  });

  it('rechaza un registro sin recibido, sin archivo válido o con fecha recibida anterior al oficio', async () => {
    const sinOficio = datos(); delete (sinOficio.informeInicial as any).numeroOficio;
    const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
    await expect(pipe.transform({ datos: JSON.stringify(sinOficio) }, { type: 'body', metatype: RegistroTuristaBody })).rejects.toThrow();
    await expect(service.crear('usuario-1', datos(), undefined)).rejects.toThrow('Adjunta el informe');
    await expect(service.crear('usuario-1', datos(), { ...file(), buffer: Buffer.from('no es PDF') })).rejects.toThrow('El archivo debe ser');
    const reversed = datos(); reversed.informeInicial.fechaRecibido = '2025-05-09';
    await expect(service.crear('usuario-1', reversed, file())).rejects.toThrow('fecha de recibido');
    expect(drive.uploadFile).not.toHaveBeenCalled();
  });

  it('no sube archivos cuando el DEIC ya existe', async () => {
    model.exists.mockResolvedValue({ _id: 'existente' });
    await expect(service.crear('usuario-1', datos(), file())).rejects.toThrow('Ya registraste');
    expect(drive.uploadFile).not.toHaveBeenCalled();
  });

  it('permite un desconocido descrito y rechaza uno sin descripción', async () => {
    const value: any = datos(); value.sindicados = [{ identificacion: 'Desconocido', descripcionFisica: 'Descripción referida por la víctima' }];
    const saved = await service.crear('usuario-1', value, file());
    expect(saved.sindicados[0].nombre).toBeUndefined();
    delete value.sindicados[0].descripcionFisica;
    await expect(service.crear('usuario-1', value, file())).rejects.toThrow('descripción');
  });

  it('no devuelve expedientes ajenos aunque se conozca su ID', async () => {
    const exec = jest.fn().mockResolvedValue(null);
    model.findOne.mockReturnValue({ lean: () => ({ exec }) });
    await expect(service.obtener('usuario-2', '507f1f77bcf86cd799439011')).rejects.toThrow('Expediente no encontrado');
    expect(model.findOne).toHaveBeenCalledWith({ _id: '507f1f77bcf86cd799439011', propietario: 'usuario-2' });
    await expect(service.obtener(null, '507f1f77bcf86cd799439011')).rejects.toThrow();
  });

  it('incluye departamento y nacionalidades en el listado del dashboard, limitado al propietario', async () => {
    const fila = { numeroDeic: 'T-2026-1', hecho: { delitos: ['Robo'], departamento: 'Sololá' }, victimas: [{ nacionalidad: 'Portuguesa' }] };
    const query: any = {};
    query.select = jest.fn().mockReturnValue(query);
    query.sort = jest.fn().mockReturnValue(query);
    query.lean = jest.fn().mockReturnValue(query);
    query.exec = jest.fn().mockResolvedValue([fila]);
    model.find.mockReturnValue(query);

    const resultado = await service.listar('usuario-1', {});

    expect(model.find).toHaveBeenCalledWith({ propietario: 'usuario-1' });
    const campos = query.select.mock.calls[0][0].split(' ');
    expect(campos).toEqual(expect.arrayContaining(['hecho.departamento', 'victimas.nacionalidad', 'hecho.delitos', 'informes.fechaRecibido']));
    for (const privado of ['victimas.numeroDocumento', 'victimas.telefono', 'propietario']) expect(campos).not.toContain(privado);
    expect(resultado[0]).toMatchObject({ tipo: 'Turistas', hecho: { departamento: 'Sololá' }, victimas: [{ nacionalidad: 'Portuguesa' }] });
  });

  it('agrega atómicamente otro oficio sin cambiar DEIC, MP ni informes anteriores', async () => {
    const id = '507f1f77bcf86cd799439011';
    model.findOne.mockReturnValue({ lean: () => ({ exec: async () => ({ _id: id, numeroDeic: 'T-2025-1', numeroMp: 'MP-2025-1', informes: [informe()] }) }) });
    model.findOneAndUpdate.mockReturnValue({ exec: async () => ({ _id: id }) });
    const siguiente = { ...informe(), numeroOficio: 'of-002', requerimiento: { numero: 'REQ-2', fecha: '2025-05-09' } };
    await service.agregarInforme('usuario-1', id, siguiente, file());
    const [filter, update] = model.findOneAndUpdate.mock.calls[0];
    expect(filter).toMatchObject({ propietario: 'usuario-1', 'informes.numeroOficio': { $ne: 'OF-002' } });
    expect(update.$push.informes).toMatchObject({ tipo: 'Seguimiento', numeroOficio: 'OF-002', requerimiento: { numero: 'REQ-2' } });
    expect(update.$set).toEqual({ estadoInvestigacion: 'Informado' });
    expect(drive.uploadFile.mock.calls[0][0].originalname).toBe('T-2025-1_OFICIO-OF-002.pdf');
    drive.uploadFile.mockClear();
    await expect(service.agregarInforme('usuario-1', id, informe(), file())).rejects.toThrow('ya está registrado');
    expect(drive.uploadFile).not.toHaveBeenCalled();
  });

  it('normaliza separadores del nombre sin modificar los números del expediente ni el archivo original', async () => {
    const dto = datos(); dto.numeroDeic = ' deic/2025/01 '; dto.informeInicial.numeroOficio = ' 015/2025 : fiscalía ';
    const archivo = file(); archivo.originalname = 'escaneo.PDF';
    const caso = await service.crear('usuario-1', dto, archivo);
    const enviado = drive.uploadFile.mock.calls[0][0];
    expect(enviado.originalname).toBe('DEIC-2025-01_OFICIO-015-2025-FISCALÍA.pdf');
    expect(enviado.buffer).toBe(archivo.buffer);
    expect(archivo.originalname).toBe('escaneo.PDF');
    expect(caso.numeroDeic).toBe('DEIC/2025/01');
    expect(caso.informes[0].numeroOficio).toBe('015/2025 : FISCALÍA');
  });
});
