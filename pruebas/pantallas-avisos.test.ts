import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { simulado } from '@/api/simulado/servidor';
import { usePedido } from '@/features/carrito/usePedido';

import { abrirApp, armarPedido, prepararPruebas, tocar } from './ayuda';

prepararPruebas();

test('un producto no disponible no se puede agregar', async () => {
  await abrirApp();
  await tocar('Nuevo pedido');
  const ensalada = await screen.findByRole('button', { name: /^Ensalada fresca, No disponible/ });
  expect(ensalada).toBeDisabled();
  await fireEvent.press(ensalada);
  expect(usePedido.getState().lineas).toEqual([]);
});

test('precio nuevo y producto agotado: avisa y bloquea el cobro hasta aceptar', async () => {
  await abrirApp();
  await armarPedido();
  simulado.carta.productos[0]!.variantes[1]!.precio_centimos = 2700;
  simulado.carta.productos.find((p) => p.id === 'prd_papas')!.disponible = false;
  await tocar('Continuar');
  await tocar('Para comer aquí');
  await tocar('Seguir sin nombre');
  expect(await screen.findByText('1/4 de pollo con papas: antes S/ 25.00, ahora S/ 27.00.')).toBeOnTheScreen();
  expect(screen.getByText('Porción de papas: ya no está disponible.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Cobrar/ })).toBeDisabled();
  await tocar('Quitar y actualizar');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 51.00' })).toBeEnabled());
});

test('sin internet: conserva el pedido y la carta, pero no deja cobrar', async () => {
  await abrirApp();
  await armarPedido();
  simulado.sinRed = true;
  await tocar('Continuar');
  await tocar('Para llevar');
  await tocar('Seguir sin nombre');
  expect(await screen.findByText('Sin conexión', {}, { timeout: 4000 })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Cobrar/ })).toBeDisabled();
  const reintentar = await screen.findByRole('button', { name: 'Reintentar' }, { timeout: 4000 });
  simulado.sinRed = false;
  await fireEvent.press(reintentar);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 59.00' })).toBeEnabled());
});
