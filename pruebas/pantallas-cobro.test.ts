import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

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

async function hastaComprobante() {
  await abrirApp();
  await screen.findByRole('button', { name: 'Nuevo pedido' });
  await act(async () => {
    clienteConsultas.setQueryData(['caja'], await abrirCaja(10_000));
  });
  await armarPedido();
  await tocar('Continuar');
  await tocar('Para llevar');
  await tocar('Seguir sin nombre');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cobrar S/ 59.00' })).toBeEnabled());
  await tocar('Cobrar S/ 59.00');
}
const elegirRadio = async (nombre: string | RegExp) => fireEvent.press(await screen.findByRole('radio', { name: nombre }));
const ventas = async () => (await leerCaja()).turno!.ventas_por_comprobante;

test('efectivo: muestra el vuelto, un doble toque registra una sola venta y se imprime', async () => {
  await hastaComprobante();
  await tocar('Ir a cobrar');
  // Solo se sugieren billetes que alcanzan; otro monto se escribe.
  expect(screen.queryByRole('button', { name: 'S/ 50' })).toBeNull();
  await tocar('S/ 100');
  expect(await screen.findByText('S/ 41.00')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Recibido'), '70');
  expect(await screen.findByText('S/ 11.00')).toBeOnTheScreen();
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

test('sin pago confirmado no hay venta ni comprobante', async () => {
  await hastaComprobante();
  await tocar('Ir a cobrar');
  await tocar('Confirmar pago');
  expect(await screen.findByText('Elija o escriba cuánto recibió.')).toBeOnTheScreen();
  expect(useImpresion.getState().recientes).toEqual([]);
  expect(await ventas()).toEqual([]);
});

test('factura con RUC y pago mixto', async () => {
  await hastaComprobante();
  await elegirRadio(/^Factura/);
  await tocar('Ir a cobrar');
  expect(screen.queryByRole('button', { name: 'Confirmar pago' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('RUC del cliente'), '20600000005');
  await waitFor(() => expect(screen.getByLabelText('Razón social').props.value).not.toBe(''));
  await tocar('Ir a cobrar');
  await fireEvent.changeText(await screen.findByLabelText('Recibido'), '20');
  await tocar('Agregar S/ 20.00');
  await elegirRadio('Yape');
  await fireEvent.changeText(await screen.findByLabelText('Número de operación'), '123456');
  await tocar('El Yape llegó');
  expect(await screen.findByText('Pago confirmado')).toBeOnTheScreen();
  expect(useImpresion.getState().recientes[0]!.documento.pagos).toHaveLength(2);
});

test('se pierde la respuesta del pago: verifica solo y no duplica', async () => {
  await hastaComprobante();
  await tocar('Ir a cobrar');
  await tocar('Exacto');
  simulado.perderRespuestas = 1;
  await tocar('Confirmar pago');
  expect(await screen.findByText('No vuelva a cobrar')).toBeOnTheScreen();
  expect(await screen.findByText('Pago confirmado', {}, { timeout: 9_000 })).toBeOnTheScreen();
  expect(await ventas()).toEqual([expect.objectContaining({ cantidad: 1 })]);
});

test('ticketera apagada: la venta queda registrada y ofrece reintentar', async () => {
  await hastaComprobante();
  const driver = jest.requireMock('react-native-thermal-printer-driver').default;
  driver.printRaw.mockRejectedValueOnce(new Error('sin conexión'));
  useImpresion.setState({ ajustes: { conexion: 'red', direccion: '192.168.1.50', nombre: '192.168.1.50', papel: 80 } });
  await tocar('Ir a cobrar');
  await tocar('Exacto');
  await tocar('Confirmar pago');
  expect(await screen.findByText('No se pudo imprimir')).toBeOnTheScreen();
  expect(await ventas()).toEqual([expect.objectContaining({ cantidad: 1 })]);
});
