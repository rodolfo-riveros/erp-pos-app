import { baseDesdeDireccion } from '@/api/direccion';
import { ErrorApi, ErrorContrato, ErrorRed } from '@/api/errores';
import { obtener } from '@/api/cliente';
import { cotizarVenta, leerCarta, leerConfiguracion } from '@/api/servicios';
import { ACCESO_DEMO, PERSONAS_DEMO } from '@/api/simulado/datos';
import { reiniciarSimulado, simulado } from '@/api/simulado/servidor';
import { useSesion } from '@/features/sesion/useSesion';
import { z } from 'zod';

const BASE = baseDesdeDireccion(ACCESO_DEMO.direccion)!;
const item = (producto_id: string, variante_id: string, cantidad: number, opciones: string[] = []) => ({
  producto_id,
  variante_id,
  cantidad,
  opciones,
  nota: null,
});

beforeEach(async () => {
  reiniciarSimulado();
  simulado.demoraMs = 0;
  await useSesion.getState().desvincular();
  await useSesion.getState().vincular(BASE, ACCESO_DEMO.usuario, ACCESO_DEMO.clave);
});
const ingresar = () => useSesion.getState().ingresar('per_rosa', PERSONAS_DEMO[0]!.pin);

test('dirección del negocio: solo HTTPS y host válido', () => {
  expect(baseDesdeDireccion(' https://MiPolleria.dominio.pe/login ')).toBe('https://mipolleria.dominio.pe/api/v1');
  for (const mala of ['', 'hola', 'http://a.pe', 'a b.pe', 'a.pe:80@x']) expect(baseDesdeDireccion(mala)).toBeNull();
});

test('dirección del ERP en la red local: solo en desarrollo', () => {
  expect(baseDesdeDireccion('http://10.0.2.2:8000/ingresar')).toBe('http://10.0.2.2:8000/api/v1');
  expect(baseDesdeDireccion('192.168.1.20:8000')).toBe('http://192.168.1.20:8000/api/v1');
  expect(baseDesdeDireccion('10.0.2.2/mi-erp/public')).toBe('http://10.0.2.2/mi-erp/public/api/v1');
  expect(baseDesdeDireccion('http://10.0.2.2/mi-erp/public/ingresar')).toBe('http://10.0.2.2/mi-erp/public/api/v1');
  expect(baseDesdeDireccion('http://8.8.8.8:8000')).toBeNull();
  expect(baseDesdeDireccion('http://10.0.2.2:8000', false)).toBeNull();
});

test('el PIN de otra persona no sirve', async () => {
  await expect(useSesion.getState().ingresar('per_luis', '1234')).rejects.toMatchObject({ codigo: 'pin_incorrecto' });
});

test('clave incorrecta no vincula', async () => {
  await useSesion.getState().desvincular();
  await expect(useSesion.getState().vincular(BASE, 'demo', 'mala')).rejects.toBeInstanceOf(ErrorApi);
  expect(useSesion.getState().equipo).toBeNull();
});

test('el PIN se bloquea al quinto fallo y ya no acepta ni el correcto', async () => {
  for (let i = 4; i >= 1; i--)
    await expect(useSesion.getState().ingresar('per_rosa', '0000')).rejects.toMatchObject({ intentosRestantes: i });
  await expect(useSesion.getState().ingresar('per_rosa', '0000')).rejects.toMatchObject({ codigo: 'pin_bloqueado' });
  await expect(ingresar()).rejects.toMatchObject({ codigo: 'pin_bloqueado' });
});

test('la sesión se restaura al reabrir la app', async () => {
  await ingresar();
  useSesion.setState({ equipo: null, sesion: null });
  await useSesion.getState().restaurar();
  expect(useSesion.getState().sesion?.persona.nombre).toBe('Rosa');
});

test('un token vencido devuelve al PIN', async () => {
  await ingresar();
  useSesion.setState((s) => ({ sesion: { ...s.sesion!, token: 'vencido' } }));
  await expect(leerConfiguracion()).rejects.toMatchObject({ estado: 401 });
  expect(useSesion.getState().sesion).toBeNull();
  expect(useSesion.getState().equipo).not.toBeNull();
});

test('la carta usa ETag y se actualiza cuando cambia', async () => {
  await ingresar();
  const primera = await leerCarta();
  expect(await leerCarta()).toEqual(primera);
  simulado.carta.productos[0]!.variantes[0]!.precio_centimos = 8000;
  expect((await leerCarta()).productos[0]!.variantes[0]!.precio_centimos).toBe(8000);
});

test('sin red avisa y marca el estado', async () => {
  await ingresar();
  simulado.sinRed = true;
  await expect(leerCarta()).rejects.toBeInstanceOf(ErrorRed);
  expect(useSesion.getState().enLinea).toBe(false);
  simulado.sinRed = false;
  await leerCarta();
  expect(useSesion.getState().enLinea).toBe(true);
});

test('una respuesta fuera del contrato no pasa', async () => {
  await ingresar();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  await expect(obtener('/configuracion', z.object({ otro: z.string() }))).rejects.toBeInstanceOf(ErrorContrato);
});

describe('cotización', () => {
  beforeEach(ingresar);
  const pedido = [item('prd_pollo', 'var_cuarto', 2, ['opc_pierna'])];

  test('usa la tasa de 2026 y la de 2027 según la fecha', async () => {
    simulado.ahora = () => new Date('2026-12-31T20:00:00Z');
    expect(await cotizarVenta(pedido)).toMatchObject({ total_centimos: 5000, base_centimos: 4525, impuesto_centimos: 475 });
    simulado.ahora = () => new Date('2027-01-01T15:00:00Z');
    expect(await cotizarVenta(pedido)).toMatchObject({ total_centimos: 5000, base_centimos: 4348, impuesto_centimos: 652 });
  });

  test('vende sin presa, rechaza si falta algo obligatorio y marca lo no disponible', async () => {
    expect(await cotizarVenta([item('prd_pollo', 'var_cuarto', 1)])).toMatchObject({ total_centimos: 2500 });
    simulado.carta.productos[0]!.grupos[0]!.minimo = 1;
    await expect(cotizarVenta([item('prd_pollo', 'var_cuarto', 1)])).rejects.toMatchObject({ codigo: 'falta_opcion' });
    const r = await cotizarVenta([item('prd_ensalada', 'var_ensalada', 1), item('prd_papas', 'var_papas', 1)]);
    expect(r.items.map((i) => i.disponible)).toEqual([false, true]);
    expect(r.total_centimos).toBe(1000);
  });
});
