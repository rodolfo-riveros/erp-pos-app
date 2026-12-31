import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { leerCaja } from '@/api/servicios';
import { usePedido } from '@/features/carrito/usePedido';
import { useSesion } from '@/features/sesion/useSesion';

import { abrirApp, armarPedido, prepararPruebas, tocar } from './ayuda';

prepararPruebas();
jest.setTimeout(30_000);

test('caja: abre con monto inicial y cierra mostrando la diferencia', async () => {
  await abrirApp();
  await tocar(/^Caja/);
  await fireEvent.changeText(await screen.findByLabelText('Monto inicial en efectivo'), '100');
  await tocar('Abrir caja');
  await fireEvent.changeText(await screen.findByLabelText('Efectivo contado para cerrar'), '95.50');
  await tocar('Cerrar caja');
  expect(await screen.findByText('Falta')).toBeOnTheScreen();
  expect(screen.getByText('S/ 4.50')).toBeOnTheScreen();
  expect((await leerCaja()).abierta).toBe(false);
});

test('voz: propone y solo agrega cuando el cajero confirma', async () => {
  await abrirApp();
  await tocar('Nuevo pedido');
  await tocar('Dictar pedido');
  await fireEvent.changeText(await screen.findByLabelText('También puede escribirlo'), 'dos cuartos parte pierna para llevar');
  await tocar('Interpretar lo escrito');
  expect(await screen.findByText('Esto entendí')).toBeOnTheScreen();
  expect(usePedido.getState().lineas).toEqual([]);
  await tocar('Agregar al pedido');
  await waitFor(() => expect(usePedido.getState().lineas).toEqual([expect.objectContaining({ cantidad: 2 })]));
  expect(usePedido.getState().tipoAtencion).toBe('llevar');
});

test('el tomador de pedidos no cobra: pasa a caja y el pedido se conserva', async () => {
  await abrirApp();
  await act(async () => {
    await useSesion.getState().cambiarPersona();
    await useSesion.getState().ingresar('per_luis', '2468');
  });
  await armarPedido();
  await tocar('Continuar');
  await tocar('Para llevar');
  await tocar('Seguir sin nombre');
  expect(await screen.findByRole('button', { name: 'Pasar a caja' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Cobrar/ })).toBeNull();
  await act(() => useSesion.getState().cambiarPersona());
  expect(usePedido.getState().lineas).toHaveLength(4);
});
