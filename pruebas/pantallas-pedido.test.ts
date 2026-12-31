import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ACCESO_DEMO } from '@/api/simulado/datos';
import { simulado } from '@/api/simulado/servidor';

import { abrirApp, armarPedido, prepararPruebas, tocar } from './ayuda';

prepararPruebas();

test('ingreso: vincula el equipo y entra con PIN', async () => {
  await abrirApp({ conPersona: false });
  await fireEvent.changeText(await screen.findByLabelText('Dirección del negocio'), ACCESO_DEMO.direccion);
  await fireEvent.changeText(screen.getByLabelText('Usuario o correo'), ACCESO_DEMO.usuario);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), ACCESO_DEMO.clave);
  await tocar('Vincular');
  await fireEvent.press(await screen.findByRole('radio', { name: 'Rosa, Caja' }));
  for (const d of '1234') await tocar(d);
  expect(await screen.findByRole('button', { name: 'Nuevo pedido' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Rosa' })).toBeOnTheScreen();
});

test('pedido completo de 4 productos hasta el resumen', async () => {
  simulado.ahora = () => new Date('2026-12-30T17:00:00Z');
  await abrirApp();
  await armarPedido();
  await tocar('Continuar');
  // Ya hay bebida: no la sugiere y pasa directo a la atención.
  await tocar('Para llevar');
  await fireEvent.changeText(await screen.findByLabelText('Nombre del cliente (opcional)'), 'Ana');
  await tocar('Continuar');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 59.00' })).toBeEnabled());
  expect(screen.getByText('Base S/ 53.39')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Ana' })).toBeOnTheScreen();
});

test('sugiere bebida una sola vez y se salta con un toque', async () => {
  await abrirApp();
  await tocar('Nuevo pedido');
  await tocar(/^Porción de papas/);
  await tocar('Continuar');
  expect(await screen.findByText('¿Desea agregar una bebida?')).toBeOnTheScreen();
  await tocar('No, gracias');
  expect(await screen.findByText('¿Para comer aquí o para llevar?')).toBeOnTheScreen();
});
