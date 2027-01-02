import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { abrirCaja, leerCaja } from '@/api/servicios';
import { simulado } from '@/api/simulado/servidor';
import { usePedido } from '@/features/carrito/usePedido';
import { useCobro } from '@/features/cobro/useCobro';
import { useImpresion } from '@/features/impresion/useImpresion';
import { clienteConsultas } from '@/lib/consultas';

import { abrirApp, armarPedido, prepararPruebas, tocar } from './ayuda';

prepararPruebas();
jest.setTimeout(30_000);

beforeEach(() => {
  simulado.ahora = () => new Date('2026-12-30T17:00:00Z');
  useImpresion.setState({ recientes: [], ajustes: { conexion: 'pantalla', direccion: '', nombre: 'En pantalla', papel: 80 } });
});

async function hastaResumen() {
  await abrirApp();
  await screen.findByRole('button', { name: 'Nuevo pedido' });
  await act(async () => {
    clienteConsultas.setQueryData(['caja'], await abrirCaja(10_000));
  });
  await armarPedido();
  await tocar('Continuar');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 59.00' })).toBeEnabled());
}
async function conDni() {
  await hastaResumen();
  await elegirRadio('Boleta');
  await fireEvent.changeText(screen.getByLabelText('DNI del cliente'), '12345678');
  await waitFor(() => expect(screen.getByLabelText('Apellidos y nombres').props.value).toBe('Prueba Simulada Ana'));
}
const elegirRadio = async (nombre: string | RegExp) => fireEvent.press(await screen.findByRole('radio', { name: nombre }));
/** La pantalla ignora los toques de su primer medio segundo. */
const pausa = () => act(async () => jest.advanceTimersByTime(550));
const confirmar = async () => {
  await screen.findByRole('button', { name: 'Confirmar pago' });
  await pausa();
  await tocar('Confirmar pago');
};
const ventas = async () => (await leerCaja()).turno!.ventas_por_comprobante;

test('efectivo: muestra el vuelto, un doble toque registra una sola venta y se imprime', async () => {
  await conDni();
  await tocar('Cobrar S/ 59.00');
  // Solo se sugieren billetes que alcanzan; otro monto se escribe.
  expect(screen.queryByRole('button', { name: 'S/ 50' })).toBeNull();
  await tocar('S/ 100');
  expect(await screen.findByText('S/ 41.00')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Recibido'), '70');
  expect(await screen.findByText('S/ 11.00')).toBeOnTheScreen();
  await pausa();
  const boton = screen.getByRole('button', { name: 'Confirmar pago' });
  // Dos toques en el mismo instante, sin que la pantalla alcance a redibujarse entre ellos.
  const toque = { nativeEvent: {}, persist: () => {}, stopPropagation: () => {} };
  await act(async () => {
    boton.props.onClick(toque);
    boton.props.onClick(toque);
  });
  expect(await screen.findByText('Pago confirmado')).toBeOnTheScreen();
  await waitFor(() => expect(useImpresion.getState().recientes[0]?.impreso).toBe(true));
  expect(useImpresion.getState().recientes).toHaveLength(1);
  expect(await ventas()).toEqual([expect.objectContaining({ tipo: 'boleta', cantidad: 1, total_centimos: 5900 })]);
  expect(usePedido.getState().lineas).toEqual([]);
  expect(useCobro.getState().intento).toBeNull();
});

test('efectivo justo: se cobra sin elegir ni escribir nada', async () => {
  await hastaResumen();
  await tocar('Cobrar S/ 59.00');
  await confirmar();
  expect(await screen.findByText('Pago confirmado')).toBeOnTheScreen();
  expect(useImpresion.getState().recientes[0]!.documento).toMatchObject({ total_centimos: 5900, vuelto_centimos: 0 });
});

test('un doble toque en Cobrar no confirma el pago', async () => {
  await hastaResumen();
  await tocar('Cobrar S/ 59.00');
  await tocar('Confirmar pago');
  await pausa();
  expect(screen.getByRole('button', { name: 'Confirmar pago' })).toBeOnTheScreen();
  expect(await ventas()).toEqual([]);
});

test('Yape: la parte solo se pide si se va a pagar con más de un medio', async () => {
  await hastaResumen();
  await tocar('Cobrar S/ 59.00');
  await elegirRadio('Yape');
  expect(screen.queryByLabelText('Monto de esta parte')).toBeNull();
  await tocar('Pagar solo una parte');
  await fireEvent.changeText(await screen.findByLabelText('Monto de esta parte'), '30');
  await pausa();
  await tocar('Agregar S/ 30.00');
  expect(await screen.findByText('Falta cobrar, de S/ 59.00')).toBeOnTheScreen();
  expect(await ventas()).toEqual([]);
});

test.each(['Tarjeta', 'Yape', 'Plin'])('%s: se confirma con un toque, sin número de operación', async (medio) => {
  await hastaResumen();
  await tocar('Cobrar S/ 59.00');
  await elegirRadio(medio);
  expect(screen.queryByLabelText('Número de operación')).toBeNull();
  await confirmar();
  expect(await screen.findByText('Pago confirmado')).toBeOnTheScreen();
  expect(useImpresion.getState().recientes[0]!.documento.pagos).toEqual([{ medio: medio.toLowerCase(), monto_centimos: 5900 }]);
});

test('si el negocio pide el número de operación, no se cobra sin él', async () => {
  simulado.opciones = { pedir_operacion: true };
  await hastaResumen();
  await tocar('Cobrar S/ 59.00');
  await elegirRadio('Yape');
  await confirmar();
  expect(await screen.findByText('Anote el número de operación (mínimo 3 caracteres).')).toBeOnTheScreen();
  expect(await ventas()).toEqual([]);
  await fireEvent.changeText(screen.getByLabelText('Número de operación'), '123456');
  await tocar('Confirmar pago');
  expect(await screen.findByText('Pago confirmado')).toBeOnTheScreen();
});

test('un doble toque en Agregar no confirma lo que falta', async () => {
  await hastaResumen();
  await tocar('Cobrar S/ 59.00');
  await fireEvent.changeText(await screen.findByLabelText('Recibido'), '20');
  await pausa();
  await tocar('Agregar S/ 20.00');
  await tocar('Confirmar pago');
  await pausa();
  expect(screen.getByText('Falta cobrar, de S/ 59.00')).toBeOnTheScreen();
  expect(await ventas()).toEqual([]);
});

test('sin pago confirmado no hay venta ni comprobante', async () => {
  await conDni();
  await tocar('Cobrar S/ 59.00');
  await fireEvent.changeText(await screen.findByLabelText('Recibido'), '0');
  await confirmar();
  expect(await screen.findByText('Revise cuánto recibió.')).toBeOnTheScreen();
  expect(useImpresion.getState().recientes).toEqual([]);
  expect(await ventas()).toEqual([]);
});

test('boleta con DNI: trae los apellidos y nombres, y volver a tocar Boleta no los borra', async () => {
  await conDni();
  await elegirRadio('Boleta');
  await tocar('Cobrar S/ 59.00');
  await tocar('Exacto');
  await confirmar();
  expect(await screen.findByText('Pago confirmado')).toBeOnTheScreen();
  expect(useImpresion.getState().recientes[0]!.documento.cliente?.nombre).toBe('Prueba Simulada Ana');
});

test('factura con RUC y pago mixto', async () => {
  await hastaResumen();
  await elegirRadio(/^Factura/);
  await tocar('Cobrar S/ 59.00');
  expect(screen.queryByRole('button', { name: 'Confirmar pago' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('RUC del cliente'), '20600000005');
  await waitFor(() => expect(screen.getByLabelText('Razón social').props.value).not.toBe(''));
  await tocar('Cobrar S/ 59.00');
  await fireEvent.changeText(await screen.findByLabelText('Recibido'), '20');
  await pausa();
  await tocar('Agregar S/ 20.00');
  await elegirRadio('Yape');
  await pausa();
  await tocar('Confirmar pago');
  expect(await screen.findByText('Pago confirmado')).toBeOnTheScreen();
  expect(useImpresion.getState().recientes[0]!.documento.pagos).toHaveLength(2);
});

test('se pierde la respuesta del pago: verifica solo y no duplica', async () => {
  await conDni();
  await tocar('Cobrar S/ 59.00');
  await tocar('Exacto');
  simulado.perderRespuestas = 1;
  await confirmar();
  expect(await screen.findByText('No vuelva a cobrar')).toBeOnTheScreen();
  expect(await screen.findByText('Pago confirmado', {}, { timeout: 9_000 })).toBeOnTheScreen();
  expect(await ventas()).toEqual([expect.objectContaining({ cantidad: 1 })]);
});

test('ticketera apagada: la venta queda registrada y ofrece reintentar', async () => {
  await conDni();
  const driver = jest.requireMock('react-native-thermal-printer-driver').default;
  driver.printRaw.mockRejectedValueOnce(new Error('sin conexión'));
  useImpresion.setState({ ajustes: { conexion: 'red', direccion: '192.168.1.50', nombre: '192.168.1.50', papel: 80 } });
  await tocar('Cobrar S/ 59.00');
  await tocar('Exacto');
  await confirmar();
  expect(await screen.findByText('No se pudo imprimir')).toBeOnTheScreen();
  expect(await ventas()).toEqual([expect.objectContaining({ cantidad: 1 })]);
});

test('la boleta no deja cobrar sin DNI; la nota de venta pasa directo al pago', async () => {
  await hastaResumen();
  await elegirRadio('Boleta');
  await tocar('Cobrar S/ 59.00');
  expect(await screen.findByText('El DNI tiene 8 dígitos.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Confirmar pago' })).toBeNull();
  await elegirRadio('Nota de venta');
  await tocar('Cobrar S/ 59.00');
  expect(await screen.findByRole('button', { name: 'Confirmar pago' })).toBeOnTheScreen();
});

test('al pasar a llevar el precio cambia solo, y al volver también', async () => {
  simulado.recargoLlevar = 100;
  await hastaResumen();
  await tocar('Para comer aquí');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 63.00' })).toBeEnabled());
  expect(screen.queryByText('El pedido cambió')).toBeNull();
  await tocar('Para llevar');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 59.00' })).toBeEnabled());
  // Otro cambio de precio, sin tocar la atención, sí se avisa.
  simulado.carta.productos[0]!.variantes[1]!.precio_centimos = 2700;
  await act(() => clienteConsultas.invalidateQueries({ queryKey: ['cotizacion'] }));
  expect(await screen.findByText('El pedido cambió')).toBeOnTheScreen();
});

test('un pedido nuevo vuelve a la nota de venta y no hereda el DNI del anterior', async () => {
  await conDni();
  await tocar('Volver');
  await tocar('Volver al inicio');
  const alerta = jest.spyOn(Alert, 'alert');
  await tocar('Nuevo pedido');
  await act(async () => alerta.mock.calls[0]![2]![1]!.onPress!());
  expect(useCobro.getState().comprobante).toMatchObject({ tipo: 'nota_venta', numero: '', nombre: '' });
});
