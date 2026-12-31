import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';

import type { DocumentoImpresion } from '@/api/esquemas';
import { compartirComprobante, nombreArchivo } from '@/features/impresion/compartirComprobante';
import { useTostadas } from '@/ui/tostadas';

const doc: DocumentoImpresion = {
  venta_id: 'v',
  numero_pedido: 47,
  negocio: { nombre_comercial: 'Pollos & Brasas <Ñusta>', razon_social: 'Empresa de Prueba S.A.C.', ruc: '20123456786', direccion: 'Avenida de Prueba 123' },
  comprobante: { tipo: 'boleta', titulo: 'Boleta de venta electrónica', serie_numero: 'B001-47', emitido_en: '2026-12-31T04:05:00Z' },
  cliente: null,
  tipo_atencion: 'llevar',
  nombre_cliente: 'Ana',
  items: [{ cantidad: 1, descripcion: 'Mostrito', detalle: 'Pierna', nota: null, importe_centimos: 2_000 }],
  base_centimos: 1_810,
  impuesto_centimos: 190,
  tasa_pb: 1050,
  total_centimos: 2_000,
  total_en_letras: 'veinte con 00/100 soles',
  pagos: [{ medio: 'yape', monto_centimos: 2_000 }],
  vuelto_centimos: 0,
  qr: 'QR',
  resumen_firma: 'abc',
  leyenda: 'Representación impresa de la boleta de venta electrónica.',
  pdf_url: 'https://erp.test/comprobante',
  mensaje: null,
};
const crear = jest.mocked(printToFileAsync);
const compartir = jest.mocked(shareAsync);
const html = () => crear.mock.calls.at(-1)?.[0]?.html ?? '';

beforeEach(() => {
  jest.clearAllMocks();
  useTostadas.setState({ lista: [] });
});

test('comparte el PDF como archivo con su nombre, sin enlace', async () => {
  await compartirComprobante(doc, false);
  expect(compartir).toHaveBeenCalledTimes(1);
  expect(compartir.mock.calls[0]![0]).toMatch(/^file:.*Boleta(%20| )B001-47\.pdf$/);
  expect(compartir.mock.calls[0]![1]).toMatchObject({ mimeType: 'application/pdf' });
  expect(html()).toContain('Pollos &amp; Brasas');
  expect(html()).toContain('<svg');
  expect(html()).not.toContain('erp.test');
  expect(html()).not.toContain('ANULADA');
});

test('la factura y la nota de venta también se comparten', async () => {
  const como = (tipo: 'factura' | 'nota_venta', serie_numero: string) => ({ ...doc, comprobante: { ...doc.comprobante, tipo, serie_numero } });
  expect(nombreArchivo(como('factura', 'F001-3'))).toBe('Factura F001-3.pdf');
  expect(nombreArchivo(como('nota_venta', 'NV01/9'))).toBe('Nota de venta NV01-9.pdf');
  await compartirComprobante({ ...como('nota_venta', 'NV01-9'), pdf_url: null, qr: null }, false);
  expect(compartir).toHaveBeenCalledTimes(1);
  expect(html()).toContain('No es comprobante de pago');
  expect(html()).not.toContain('<svg');
});

test('una venta anulada lo dice en el PDF', async () => {
  await compartirComprobante(doc, true);
  expect(html()).toContain('VENTA ANULADA');
});

test('si se toca dos veces solo se abre una vez, y un fallo avisa sin bloquear', async () => {
  await Promise.all([compartirComprobante(doc, false), compartirComprobante(doc, false)]);
  expect(compartir).toHaveBeenCalledTimes(1);
  crear.mockRejectedValueOnce(new Error('sin espacio'));
  await compartirComprobante(doc, false);
  expect(useTostadas.getState().lista[0]?.titulo).toBe('No se pudo compartir el comprobante');
  await compartirComprobante(doc, false);
  expect(compartir).toHaveBeenCalledTimes(2);
});
