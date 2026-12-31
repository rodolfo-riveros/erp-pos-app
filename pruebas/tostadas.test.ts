import { act, screen } from '@testing-library/react-native';

import { useImpresion } from '@/features/impresion/useImpresion';
import { useSesion } from '@/features/sesion/useSesion';
import { tostada, useTostadas } from '@/ui/tostadas';

import { abrirApp, prepararPruebas, tocar } from './ayuda';

prepararPruebas();
const pantalla = { conexion: 'pantalla', direccion: '', nombre: 'En pantalla', papel: 80 } as const;

test('se cierra con su botón y con el tiempo, y no se repite', async () => {
  useImpresion.setState({ ajustes: pantalla });
  await abrirApp();
  await screen.findByRole('button', { name: 'Nuevo pedido' });
  await act(async () => {
    tostada({ tipo: 'exito', titulo: 'Guardado' });
    tostada({ tipo: 'exito', titulo: 'Guardado' });
  });
  expect(screen.getAllByText('Guardado')).toHaveLength(1);
  await tocar('Cerrar aviso');
  expect(screen.queryByText('Guardado')).toBeNull();
  jest.useFakeTimers();
  try {
    await act(async () => void tostada({ tipo: 'exito', titulo: 'Otra' }));
    await act(async () => void jest.advanceTimersByTime(4_100));
    expect(useTostadas.getState().lista).toEqual([]);
  } finally {
    jest.useRealTimers();
  }
});

test('la acción de la tostada lleva a resolver el problema', async () => {
  useImpresion.setState({ ajustes: null });
  await abrirApp();
  await tocar('Revisar impresora');
  expect(await screen.findByRole('button', { name: 'Imprimir prueba' })).toBeOnTheScreen();
  expect(useTostadas.getState().lista).toEqual([]);
});

test('avisa al perder y al recuperar la conexión', async () => {
  useImpresion.setState({ ajustes: pantalla });
  await abrirApp();
  await screen.findByRole('button', { name: 'Nuevo pedido' });
  await act(async () => useSesion.setState({ enLinea: false }));
  expect(screen.getByText('Sin conexión')).toBeOnTheScreen();
  await act(async () => useSesion.setState({ enLinea: true }));
  expect(screen.getByText('Conexión recuperada')).toBeOnTheScreen();
  expect(screen.queryByText('Sin conexión')).toBeNull();
});
