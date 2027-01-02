import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ACCESO_DEMO } from '@/api/simulado/datos';
import { simulado } from '@/api/simulado/servidor';

import { abrirApp, armarPedido, prepararPruebas, tocar } from './ayuda';

prepararPruebas();

test('ingreso: vincula el equipo y entra con PIN', async () => {
  await abrirApp({ conPersona: false });
  await tocar('Escribir la dirección');
  await fireEvent.changeText(await screen.findByLabelText('Dirección del negocio'), ACCESO_DEMO.direccion);
  await fireEvent.changeText(screen.getByLabelText('Usuario o correo'), ACCESO_DEMO.usuario);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), ACCESO_DEMO.clave);
  await tocar('Vincular');
  await fireEvent.press(await screen.findByRole('radio', { name: 'Rosa, Caja' }));
  for (const d of '1234') await tocar(d);
  expect(await screen.findByRole('button', { name: 'Nuevo pedido' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Rosa' })).toBeOnTheScreen();
});

test('pedido de 4 productos: de la carta al cobro sin preguntas', async () => {
  simulado.ahora = () => new Date('2026-12-30T17:00:00Z');
  await abrirApp();
  await armarPedido();
  await tocar('Continuar');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 59.00' })).toBeEnabled());
  expect(screen.getByText('Base S/ 53.39')).toBeOnTheScreen();
  expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel)).toEqual(['Nota de venta', 'Boleta', 'Factura']);
  expect(screen.getByRole('radio', { name: 'Nota de venta' })).toBeChecked();
  expect(screen.queryByRole('button', { name: 'Sin nombre' })).toBeNull();
  // Un toque cambia la atención, sin salir de la pantalla.
  await tocar('Para comer aquí');
  expect(await screen.findByRole('button', { name: 'Para llevar' })).toBeOnTheScreen();
});

test('si el negocio lo activa, pregunta el nombre', async () => {
  simulado.opciones = { pedir_nombre: true };
  await abrirApp();
  await armarPedido();
  await tocar('Continuar');
  await fireEvent.changeText(await screen.findByLabelText('Nombre del cliente (opcional)'), 'Ana');
  await tocar('Continuar');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 59.00' })).toBeEnabled());
  expect(screen.getByRole('button', { name: 'Ana' })).toBeOnTheScreen();
});

test('si el negocio lo activa, sugiere bebida una sola vez y se salta con un toque', async () => {
  simulado.opciones = { sugerir_bebidas: true };
  await abrirApp();
  await tocar('Nuevo pedido');
  await tocar(/^Porción de papas/);
  await tocar('Continuar');
  expect(await screen.findByText('¿Desea agregar una bebida?')).toBeOnTheScreen();
  await tocar('No, gracias');
  expect(await screen.findByRole('button', { name: /^Cobrar/ })).toBeOnTheScreen();
});
