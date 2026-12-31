import { act, screen } from '@testing-library/react-native';

import { simulado } from '@/api/simulado/servidor';
import { useNegocio } from '@/features/negocio/useNegocio';
import { useSesion } from '@/features/sesion/useSesion';
import { MARCA_INICIAL, crearEstilos, tema } from '@/tema/tema';

import { abrirApp, armarPedido, prepararPruebas, tocar } from './ayuda';

prepararPruebas();

test('toma el nombre, la frase y los colores que el negocio puso en el ERP', async () => {
  simulado.negocio = { nombre: 'Chifa Sol', lema: 'Buen provecho', color_marca: '#1B5E20', color_acento: '#FFB300', portada_url: null };
  await abrirApp();
  expect(await screen.findByText('Chifa Sol')).toBeOnTheScreen();
  expect(screen.getByText('Buen provecho')).toBeOnTheScreen();
  expect(tema.color).toMatchObject({ marca: '#1B5E20', marcaPresionada: '#154919', acento: '#FFB300' });
  // Un error sigue viéndose rojo aunque la marca sea verde.
  expect(tema.color.error).toBe('#A01822');
});

test('abre con la marca guardada aunque no haya internet, y la olvida al desvincular', async () => {
  simulado.negocio = { nombre: 'Chifa Sol', color_marca: '#1B5E20' };
  await abrirApp();
  await screen.findByText('Chifa Sol');
  useNegocio.setState({ negocio: null });
  simulado.sinRed = true;
  await act(() => useSesion.getState().restaurar());
  expect(useNegocio.getState().negocio?.nombre).toBe('Chifa Sol');

  await act(() => useSesion.getState().desvincular());
  expect(useNegocio.getState().negocio).toBeNull();
  expect(tema.color.marca).toBe(MARCA_INICIAL.marca);
});

test('no pregunta ni muestra lo que el negocio apagó', async () => {
  simulado.opciones = { atenciones: ['llevar'], pedir_nombre: false, sugerir_bebidas: false, dictado: false };
  await abrirApp();
  await screen.findByRole('button', { name: 'Nuevo pedido' });
  await armarPedido();
  expect(screen.queryByRole('button', { name: 'Dictar pedido' })).toBeNull();
  await tocar('Continuar');
  expect(await screen.findByRole('button', { name: 'Cobrar S/ 59.00' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Para llevar' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Sin nombre' })).toBeNull();
});

test('las hojas con colores se rehacen al cambiar la marca', async () => {
  const estilos = crearEstilos(() => ({ caja: { backgroundColor: tema.color.marca } }));
  expect(estilos.caja.backgroundColor).toBe(MARCA_INICIAL.marca);
  const { aplicarMarca } = jest.requireActual<typeof import('@/tema/tema')>('@/tema/tema');
  await act(async () => aplicarMarca('#123456', MARCA_INICIAL.acento));
  expect(estilos.caja.backgroundColor).toBe('#123456');
  await act(async () => aplicarMarca(MARCA_INICIAL.marca, MARCA_INICIAL.acento));
});
