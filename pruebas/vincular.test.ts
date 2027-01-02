import { act, fireEvent, screen } from '@testing-library/react-native';
import { useCameraPermissions } from 'expo-camera';

import { direccionDeQr } from '@/api/direccion';
import { ACCESO_DEMO } from '@/api/simulado/datos';
import { useSesion } from '@/features/sesion/useSesion';

import { abrirApp, prepararPruebas, tocar } from './ayuda';

prepararPruebas();

const qr = (servidor: string) => `erppos://vincular?servidor=${encodeURIComponent(servidor)}`;
const escanear = (data: string) =>
  act(async () => screen.getByTestId('camara').props.onBarcodeScanned({ data }));

test('solo acepta el QR del ERP y con una dirección segura', () => {
  expect(direccionDeQr(qr('https://sol.negocio.pe'))).toBe('https://sol.negocio.pe');
  expect(direccionDeQr(qr('http://192.168.1.20/erp/public'), true)).toBe('http://192.168.1.20/erp/public');
  expect(direccionDeQr(qr('http://192.168.1.20/erp/public'), false)).toBeNull();
  for (const otro of ['https://sol.negocio.pe', qr('http://sol.negocio.pe'), 'erppos://vincular?servidor=%E0%A4%A', 'hola', ''])
    expect(direccionDeQr(otro)).toBeNull();
});

test('se escanea el QR y solo se escriben el correo y la contraseña', async () => {
  await abrirApp({ conPersona: false });
  await tocar('Escanear QR');
  await escanear('https://otra-pagina.pe');
  expect(await screen.findByText(/Ese QR no sirve/)).toBeOnTheScreen();
  await escanear(qr(`https://${ACCESO_DEMO.direccion}`));
  expect(await screen.findByText(ACCESO_DEMO.direccion)).toBeOnTheScreen();
  expect(screen.queryByLabelText('Dirección del negocio')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Usuario o correo'), ACCESO_DEMO.usuario);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), ACCESO_DEMO.clave);
  await tocar('Vincular');
  expect(await screen.findByText(/Rosa/)).toBeOnTheScreen();
  expect(useSesion.getState().equipo).not.toBeNull();
});

test('sin cámara se puede escribir la dirección', async () => {
  jest.mocked(useCameraPermissions).mockReturnValue([{ granted: false, canAskAgain: false }, jest.fn(), jest.fn()] as never);
  await abrirApp({ conPersona: false });
  await tocar('Escanear QR');
  expect(await screen.findByRole('button', { name: 'Abrir ajustes' })).toBeOnTheScreen();
  await tocar('Volver');
  await tocar('Escribir la dirección');
  expect(await screen.findByLabelText('Dirección del negocio')).toBeOnTheScreen();
});
