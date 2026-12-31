import { screen } from '@testing-library/react-native';

import { resumenTurno } from '@/features/ventas/resumen';

import { abrirApp, prepararPruebas, tocar } from './ayuda';

prepararPruebas();
jest.setTimeout(30_000);

test('el resumen de ventas está en su pestaña y no en el inicio', async () => {
  await abrirApp();
  expect(await screen.findByRole('button', { name: 'Nuevo pedido' })).toBeOnTheScreen();
  expect(screen.queryByText('Últimos pedidos')).toBeNull();
  await tocar(/^Ventas/);
  expect(await screen.findByText('Últimos pedidos')).toBeOnTheScreen();
});

test('resumen: total, pedidos y promedio en céntimos enteros', () => {
  const turno = {
    ventas_por_comprobante: [
      { tipo: 'boleta', cantidad: 2, total_centimos: 5001 },
      { tipo: 'factura', cantidad: 1, total_centimos: 3000 },
    ],
  } as Parameters<typeof resumenTurno>[0];
  expect(resumenTurno(turno)).toEqual({ total: 8001, ventas: 3, promedio: 2667 });
  expect(resumenTurno({ ...turno, ventas_por_comprobante: [] }).promedio).toBe(0);
});

test('el 1/8 ofrece pierna, encuentro, pecho y ala', async () => {
  await abrirApp();
  await tocar('Nuevo pedido');
  await tocar(/^1\/8 de pollo/);
  for (const nombre of ['Pierna', 'Encuentro', 'Pecho', 'Ala']) expect(await screen.findByRole('button', { name: nombre })).toBeOnTheScreen();
});

test('un acceso del inicio abre la carta en esa categoría', async () => {
  await abrirApp();
  await tocar('Ver Bebidas');
  expect(await screen.findByRole('button', { name: /^Cerveza Cusqueña/ })).toBeOnTheScreen();
});
