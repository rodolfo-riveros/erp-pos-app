import { ErrorRed } from '@/api/errores';
import type { PagoNuevo, VentaNueva } from '@/api/esquemas';
import { abrirCaja, anularVenta, cerrarCaja, crearVenta, leerCaja, leerImpresion, leerVenta, registrarPago } from '@/api/servicios';
import { ACCESO_DEMO, crearCartaDemo } from '@/api/simulado/datos';
import { montoEnLetras } from '@/api/simulado/letras';
import { reiniciarSimulado, simulado } from '@/api/simulado/servidor';
import { crearIntento, ejecutarIntento, esDudoso, type Intento } from '@/features/cobro/cobrar';
import { faltaPagar, pagoSinVuelto, pagoEfectivo, sugerirEfectivo, vueltoDe } from '@/features/cobro/pagos';
import { COMPROBANTE_INICIAL, errorComprobante } from '@/features/comprobante/comprobante';
import { useSesion } from '@/features/sesion/useSesion';
import { leerMonto } from '@/lib/dinero';
import { rucValido } from '@/lib/documentos';

const servicio = { crear: crearVenta, pagar: registrarPago, leer: leerVenta };
let n = 0;
const uuid = () => `clave-${++n}`;

const venta = (cambios: Partial<VentaNueva> = {}): VentaNueva => ({
  tipo_atencion: 'aqui',
  nombre_cliente: 'Ana',
  comprobante: { tipo: 'boleta', documento_tipo: null, documento_numero: null, nombre: null, direccion: null },
  items: [{ producto_id: 'prd_pollo', variante_id: 'var_cuarto', cantidad: 2, opciones: ['opc_pierna'], nota: null }],
  total_esperado_centimos: 5000,
  ...cambios,
});
const efectivo = (recibido: number, monto = recibido): PagoNuevo => ({
  medio: 'efectivo',
  monto_centimos: monto,
  recibido_centimos: recibido,
  numero_operacion: null,
});

/** Repite el intento como lo hace la pantalla «Verificando». */
async function insistir(intento: Intento) {
  for (let i = 0; i < 6; i++) {
    try {
      return await ejecutarIntento(intento, servicio, async (id) => void (intento.ventaId = id));
    } catch (e) {
      if (!esDudoso(e)) throw e;
    }
  }
  throw new Error('No terminó');
}

beforeEach(async () => {
  reiniciarSimulado();
  simulado.demoraMs = 0;
  await useSesion.getState().desvincular();
  await useSesion.getState().vincular('https://demo.erp-pos.pe/api/v1', ACCESO_DEMO.usuario, ACCESO_DEMO.clave);
  await useSesion.getState().ingresar('per_rosa', '1234');
  await abrirCaja(10_000);
});

describe('no duplicar nunca', () => {
  test.each([1, 2, 3])('se pierden %i respuestas seguidas: una sola venta y un solo comprobante', async (perdidas) => {
    simulado.perderRespuestas = perdidas;
    const r = await insistir(crearIntento(venta(), [efectivo(5000)], uuid));
    expect(r).toMatchObject({ estado: 'pagada', numero_pedido: 1, pagado_centimos: 5000 });
    const { turno } = await leerCaja();
    expect(turno?.ventas_por_comprobante).toEqual([{ tipo: 'boleta', cantidad: 1, total_centimos: 5000 }]);
  });

  test('doble toque: la misma clave devuelve la misma venta', async () => {
    const [a, b] = await Promise.all([crearVenta(venta(), 'k1'), crearVenta(venta(), 'k1')]);
    expect(a.id).toBe(b.id);
    const pagos = await Promise.all([registrarPago(a.id, efectivo(5000), 'p1'), registrarPago(a.id, efectivo(5000), 'p1')]);
    expect(pagos.map((p) => p.comprobante.serie_numero)).toEqual(['B001-00000001', 'B001-00000001']);
  });

  test('pago mixto con corte entre un pago y otro', async () => {
    const tarjeta = pagoSinVuelto('tarjeta', 3000, '12345', 5000)!;
    const intento = crearIntento(venta(), [tarjeta, efectivo(5000, 2000)], uuid);
    simulado.perderRespuestas = 2;
    expect(await insistir(intento)).toMatchObject({ estado: 'pagada', pagado_centimos: 5000 });
    expect(await leerImpresion(intento.ventaId!)).toMatchObject({ vuelto_centimos: 3000, numero_pedido: 1 });
  });

  test('sin red es dudoso; un rechazo claro no', async () => {
    expect(esDudoso(new ErrorRed())).toBe(true);
    const malo = crearIntento(venta({ total_esperado_centimos: 4900 }), [efectivo(4900)], uuid);
    await expect(insistir(malo)).rejects.toMatchObject({ codigo: 'total_cambio' });
  });
});

test('regla principal: sin pago completo no hay comprobante', async () => {
  const v = await crearVenta(venta(), 'k');
  await registrarPago(v.id, efectivo(1000), 'p');
  expect(await leerVenta(v.id)).toMatchObject({ estado: 'esperando_pago', numero_pedido: null, comprobante: { serie_numero: null } });
  await expect(leerImpresion(v.id)).rejects.toMatchObject({ codigo: 'sin_pago' });
});

test('una venta del 01/01/2027 usa la tasa de 2027 y reinicia el número de pedido', async () => {
  const cobrar = () => insistir(crearIntento(venta(), [efectivo(5000)], uuid));
  simulado.ahora = () => new Date('2027-01-01T04:59:00Z');
  const vieja = await cobrar();
  simulado.ahora = () => new Date('2027-01-01T05:01:00Z');
  const nueva = await cobrar();
  expect(await leerImpresion(vieja.id)).toMatchObject({ tasa_pb: 1050, impuesto_centimos: 475, numero_pedido: 1 });
  expect(await leerImpresion(nueva.id)).toMatchObject({ tasa_pb: 1500, impuesto_centimos: 652, numero_pedido: 1 });
});

test('SUNAT responde después y un rechazo no borra la venta', async () => {
  const v = await insistir(crearIntento(venta(), [efectivo(5000)], uuid));
  expect(v.comprobante.estado).toBe('pendiente');
  simulado.respuestaSunat = 'rechazado';
  const luego = Date.now() + 60_000;
  simulado.ahora = () => new Date(luego);
  expect(await leerVenta(v.id)).toMatchObject({ estado: 'pagada', comprobante: { estado: 'rechazado' } });
});

test('anular exige PIN de administrador y resta de la caja', async () => {
  const v = await insistir(crearIntento(venta(), [efectivo(5000)], uuid));
  await expect(anularVenta(v.id, 'per_rosa', '1234', 'Error de pedido')).rejects.toMatchObject({ codigo: 'sin_permiso' });
  await expect(anularVenta(v.id, 'per_carmen', '0000', 'Error de pedido')).rejects.toMatchObject({ codigo: 'pin_incorrecto' });
  expect(useSesion.getState().sesion).not.toBeNull();
  expect(await anularVenta(v.id, 'per_carmen', '9876', 'Error de pedido')).toMatchObject({ estado: 'anulada' });
  // Si la respuesta se pierde, repetir no falla ni la anula dos veces.
  expect(await anularVenta(v.id, 'per_carmen', '9876', 'Error de pedido')).toMatchObject({ estado: 'anulada' });
  expect((await leerCaja()).turno?.efectivo_esperado_centimos).toBe(10_000);
});

test('caja: cuadra el efectivo, y cerrada no deja vender', async () => {
  await insistir(crearIntento(venta(), [efectivo(10_000, 5000)], uuid));
  expect(await cerrarCaja(14_900)).toEqual({ esperado_centimos: 15_000, contado_centimos: 14_900, diferencia_centimos: -100 });
  await expect(crearVenta(venta(), 'otra')).rejects.toMatchObject({ codigo: 'caja_cerrada' });
});

test('el tomador de pedido no puede cobrar', async () => {
  await useSesion.getState().ingresar('per_luis', '2468');
  await expect(crearVenta(venta(), 'k')).rejects.toMatchObject({ codigo: 'sin_permiso' });
});

test('un producto que se agota mientras se cobra detiene la venta', async () => {
  simulado.carta = crearCartaDemo();
  simulado.carta.productos[0]!.disponible = false;
  await expect(crearVenta(venta(), 'k')).rejects.toMatchObject({ codigo: 'no_disponible' });
});

describe('comprobante', () => {
  const boleta = { ...COMPROBANTE_INICIAL, tipo: 'boleta' as const };
  test('la boleta exige DNI y la factura RUC; la nota de venta no pide nada', () => {
    expect(errorComprobante(boleta)).toMatch('DNI');
    expect(errorComprobante({ ...boleta, numero: '12345678', nombre: 'Ana' })).toBeNull();
    expect(errorComprobante({ ...boleta, tipo: 'factura' })).toMatch('RUC');
    expect(errorComprobante(COMPROBANTE_INICIAL)).toBeNull();
  });
  test('RUC: válido, dígito incorrecto y longitud incorrecta', () => {
    expect(rucValido('20600000005')).toBe(true);
    expect(rucValido('20600000006')).toBe(false);
    expect(rucValido('2060000000')).toBe(false);
    expect(errorComprobante({ ...boleta, tipo: 'factura', numero: '20600000005', nombre: '' })).toMatch('razón social');
  });
});

describe('pagos', () => {
  test.each([
    [800, [1000, 2000, 5000, 10000, 20000]],
    [1000, [2000, 5000, 10000, 20000]],
    [4200, [5000, 10000, 20000]],
    [20000, [25000, 30000, 40000]],
    [23050, [25000, 30000, 40000]],
    [0, []],
  ])('para %i solo sugiere billetes que alcanzan', (falta, esperado) => {
    expect(sugerirEfectivo(falta)).toEqual(esperado);
  });

  test('vuelto y pago parcial en efectivo', () => {
    const pago = pagoEfectivo(10_000, 5900)!;
    expect(pago.monto_centimos).toBe(5900);
    expect(vueltoDe([pago])).toBe(4100);
    expect(faltaPagar(5900, [pagoEfectivo(2000, 5900)!])).toBe(3900);
    expect(pagoEfectivo(0, 5900)).toBeNull();
  });
  test('tarjeta y Yape no pasan del total y exigen operación solo si el negocio la pide', () => {
    expect(pagoSinVuelto('yape', 5900, '', 5900)).toBeNull();
    expect(pagoSinVuelto('yape', 5900, null, 5900)).toMatchObject({ monto_centimos: 5900, numero_operacion: null });
    expect(pagoSinVuelto('yape', 6000, null, 5900)).toBeNull();
    expect(pagoSinVuelto('yape', 6000, '123456', 5900)).toBeNull();
    expect(pagoSinVuelto('yape', 5900, '123456', 5900)).not.toBeNull();
  });
  test('leer montos escritos', () => {
    expect(['12.5', '12,50', '12', '0.05', '12.505', 'abc', ''].map(leerMonto)).toEqual([1250, 1250, 1200, 5, null, null, null]);
  });
});

test('total en letras', () => {
  expect(montoEnLetras(5900)).toBe('cincuenta y nueve con 00/100 soles');
  expect(montoEnLetras(12_150)).toBe('ciento veintiuno con 50/100 soles');
  expect(montoEnLetras(2_100_005)).toBe('veintiún mil con 05/100 soles');
});
