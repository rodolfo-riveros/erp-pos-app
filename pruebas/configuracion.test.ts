import { act, screen } from '@testing-library/react-native';

import { useImpresion } from '@/features/impresion/useImpresion';

import { abrirApp, prepararPruebas, tocar } from './ayuda';

prepararPruebas();
jest.setTimeout(30_000);

test('impresora y Wi-Fi están en Configuración y no en el inicio', async () => {
  useImpresion.setState({ ajustes: { conexion: 'pantalla', direccion: '', nombre: 'En pantalla', papel: 80 } });
  await abrirApp();
  expect(await screen.findByRole('button', { name: 'Nuevo pedido' })).toBeOnTheScreen();
  expect(screen.queryByText('Impresora')).toBeNull();
  expect(screen.queryByText('Internet')).toBeNull();
  await tocar(/^Configuración/);
  expect(await screen.findByRole('button', { name: 'Elegir red Wi-Fi' })).toBeOnTheScreen();
  await tocar('Cambiar impresora');
  expect(await screen.findByRole('button', { name: 'Imprimir prueba' })).toBeOnTheScreen();
});

test('el inicio avisa solo cuando falta la impresora o el internet', async () => {
  useImpresion.setState({ ajustes: null });
  await abrirApp();
  expect(await screen.findByText('Falta configurar la impresora')).toBeOnTheScreen();
  await act(async () => useImpresion.setState({ ajustes: { conexion: 'pantalla', direccion: '', nombre: 'En pantalla', papel: 80 } }));
  expect(screen.queryByText('Falta configurar la impresora')).toBeNull();
});
