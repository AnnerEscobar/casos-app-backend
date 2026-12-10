import { BusquedasController } from './busquedas.controller';
import { TuristasService } from '../turistas/turistas.service';

describe('Búsquedas unificadas', () => {
  const req = { user: { userId: 'usuario-1' } };
  let legacy: any, turistas: any, controller: BusquedasController;
  beforeEach(() => {
    legacy = {
      buscarPorExpedienteMP: jest.fn().mockResolvedValue([{ tipo: 'Maltrato', numeroMp: 'MP-1' }]),
      buscarPorNumeroDeic: jest.fn().mockResolvedValue([]), buscarPorNombre: jest.fn().mockResolvedValue([]),
      buscarPorCUI: jest.fn().mockResolvedValue([]), buscarCasosFiltrados: jest.fn().mockResolvedValue([])
    };
    turistas = { buscar: jest.fn().mockResolvedValue([{ tipo: 'Turistas', numeroMp: 'MP-1' }]), buscarFiltrados: jest.fn().mockResolvedValue([]) };
    controller = new BusquedasController(legacy, turistas);
  });
  it('devuelve todos los expedientes del mismo MP sin descartar niñez ni turistas', async () => {
    const resultados = await controller.buscarPorExpedienteMP('mp-1', req);
    expect(resultados.map(c => c.tipo)).toEqual(['Maltrato', 'Turistas']);
    expect(legacy.buscarPorExpedienteMP).toHaveBeenCalledWith('MP-1');
    expect(turistas.buscar).toHaveBeenCalledWith('usuario-1', 'numeroMp', 'mp-1');
  });
  it('incluye documentos extranjeros y consulta el oficio solo en los datos disponibles', async () => {
    await controller.buscarPorCUI('PAS-123', req);
    expect(turistas.buscar).toHaveBeenCalledWith('usuario-1', 'documento', 'PAS-123');
    await controller.buscarPorOficio('OF-2', req);
    expect(turistas.buscar).toHaveBeenCalledWith('usuario-1', 'numeroOficio', 'OF-2');
  });
  it('todos los tipos incluye las tres colecciones de niñez y la consulta personal de turistas', async () => {
    await controller.buscar({}, req);
    expect(legacy.buscarCasosFiltrados.mock.calls.map(args => args[0].tipoCaso)).toEqual(['Alerta Alba-Keneth', 'Maltrato', 'Conflicto']);
    expect(turistas.buscarFiltrados).toHaveBeenCalledWith('usuario-1', {});
  });
  it('el filtro Turistas no consulta las colecciones de niñez y aplica el rango completo del día', async () => {
    turistas.buscarFiltrados.mockResolvedValue([
      { _id: 'dentro', tipo: 'Turistas', createdAt: '2025-05-02T05:00:00Z' },
      { _id: 'fuera', tipo: 'Turistas', createdAt: '2025-05-02T06:00:00Z' }
    ]);
    const result = await controller.buscar({ tipoCaso: 'Turistas', fechaInicio: '2025-05-01', fechaFin: '2025-05-01' }, req);
    expect(result.map(c => c._id)).toEqual(['dentro']);
    expect(legacy.buscarCasosFiltrados).not.toHaveBeenCalled();
    await expect(controller.buscar({ fechaInicio: '2025-05-03', fechaFin: '2025-05-01' }, req)).rejects.toThrow('rango');
  });

  it('toda búsqueda de turistas restringe el propietario y trata caracteres especiales como texto', async () => {
    const exec = jest.fn().mockResolvedValue([]);
    const model: any = { find: jest.fn().mockReturnValue({ sort: () => ({ lean: () => ({ exec }) }) }) };
    const service = new TuristasService(model, {} as any);
    await service.buscar('usuario-1', 'nombre', 'A[B].*');
    const query = model.find.mock.calls[0][0];
    expect(query.propietario).toBe('usuario-1');
    const pattern = query.$or[0]['victimas.nombre'].$regex;
    expect(new RegExp(pattern, 'i').test('A[B].*')).toBe(true);
    expect(new RegExp(pattern, 'i').test('AB cualq')).toBe(false);
    await service.buscar('usuario-1', 'numeroOficio', ' of-2 ');
    expect(model.find).toHaveBeenLastCalledWith({ propietario: 'usuario-1', 'informes.numeroOficio': 'OF-2' });
    await expect(service.buscar(null, 'nombre', 'X')).rejects.toThrow();
  });
});
