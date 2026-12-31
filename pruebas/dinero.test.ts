import { desglosarIgv, formatearSoles, formatearTasa } from '@/lib/dinero';
import { fechaEnLima, tasaEnFecha } from '@/lib/fechas';

const TASAS = [
  { tasa_pb: 1050, desde: '2022-09-01', hasta: '2026-12-31' },
  { tasa_pb: 1500, desde: '2027-01-01', hasta: null },
];

describe('dinero', () => {
  test.each([
    [1050, 4525, 475],
    [1500, 4348, 652],
    [1800, 4237, 763],
  ])('S/ 50.00 con tasa %i', (tasa, base, impuesto) => {
    expect(desglosarIgv(5000, tasa)).toEqual({ base, impuesto });
  });

  test('base + impuesto da siempre el total, con cualquier monto', () => {
    for (const tasa of [1050, 1500, 1800])
      for (let total = 0; total <= 100_000; total += 7) {
        const { base, impuesto } = desglosarIgv(total, tasa);
        if (base + impuesto !== total || !Number.isInteger(base) || Math.abs(base - (total * 10000) / (10000 + tasa)) > 0.5)
          throw new Error(`Falla con ${total} y ${tasa}`);
      }
  });

  test('formato', () => {
    expect(formatearSoles(0)).toBe('S/ 0.00');
    expect(formatearSoles(5)).toBe('S/ 0.05');
    expect(formatearSoles(123456789)).toBe('S/ 1,234,567.89');
    expect(formatearTasa(1050)).toBe('10.5%');
    expect(() => formatearSoles(10.5)).toThrow();
  });
});

describe('cambio de año', () => {
  test('la tasa cambia a la medianoche de Lima, no de UTC', () => {
    expect(fechaEnLima(new Date('2027-01-01T04:59:59Z'))).toBe('2026-12-31');
    expect(tasaEnFecha(TASAS, new Date('2027-01-01T04:59:59Z'))?.tasa_pb).toBe(1050);
    expect(tasaEnFecha(TASAS, new Date('2027-01-01T05:00:00Z'))?.tasa_pb).toBe(1500);
  });
  test('sin tasa vigente no inventa una', () => {
    expect(tasaEnFecha(TASAS, new Date('2020-01-01T12:00:00Z'))).toBeNull();
  });
});
