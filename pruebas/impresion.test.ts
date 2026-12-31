import type { DocumentoImpresion } from '@/api/esquemas';
import { aEscPos, codificar } from '@/features/impresion/escpos';
import { direccionBluetooth, direccionRed } from '@/features/impresion/impresora';
import { COLUMNAS, componerTicket, ticketDePrueba, type AnchoPapel, type LineaTicket } from '@/features/impresion/ticket';

const doc: DocumentoImpresion = {
  venta_id: 'v',
  numero_pedido: 47,
  negocio: { nombre_comercial: 'Pollería Ñusta', razon_social: 'Empresa de Prueba S.A.C.', ruc: '20123456786', direccion: 'Avenida de Prueba 123, un distrito con nombre muy largo, Cusco' },
  comprobante: { tipo: 'boleta', titulo: 'Boleta de venta electrónica', serie_numero: 'B001-00000047', emitido_en: '2026-12-31T04:05:00Z' },
  cliente: null,
  tipo_atencion: 'llevar',
  nombre_cliente: 'Ana',
  items: [
    { cantidad: 2, descripcion: '1/4 de pollo con papas y una descripción larguísima', detalle: 'Pierna', nota: 'sin ensalada', importe_centimos: 123_450 },
  ],
  base_centimos: 111_719,
  impuesto_centimos: 11_731,
  tasa_pb: 1050,
  total_centimos: 123_450,
  total_en_letras: 'mil doscientos treinta y cuatro con 50/100 soles',
  pagos: [{ medio: 'efectivo', monto_centimos: 123_450 }],
  vuelto_centimos: 550,
  qr: 'QR',
  resumen_firma: 'abc',
  leyenda: 'Representación impresa de la boleta de venta electrónica.',
  pdf_url: null,
  mensaje: 'Gracias por su compra',
};
const textos = (t: LineaTicket[]) => t.flatMap((l) => (l.tipo === 'texto' ? [l.texto] : []));

test.each<AnchoPapel>([58, 80])('en %i mm ninguna línea se sale del papel', (papel) => {
  for (const t of [componerTicket(doc, papel, true), ticketDePrueba(papel)])
    for (const l of t) if (l.tipo === 'texto') expect(l.texto.length * l.escala).toBeLessThanOrEqual(COLUMNAS[papel]);
});

test('la boleta lleva QR, IGV, vuelto, hora de Lima y número grande', () => {
  const t = componerTicket(doc, 80, false);
  const todo = textos(t).join('\n');
  expect(t.some((l) => l.tipo === 'qr')).toBe(true);
  for (const x of ['IGV 10.5%', 'Efectivo recibido', 'S/ 1,240.00', 'Vuelto', '30/12/2026 23:05', 'Nota: sin ensalada', 'Para llevar']) expect(todo).toContain(x);
  expect(t).toContainEqual({ tipo: 'texto', texto: '47', centro: true, negrita: true, escala: 4 });
  expect(todo).not.toContain('COPIA');
});

test('la reimpresión dice COPIA', () => expect(textos(componerTicket(doc, 58, true))[0]).toBe('COPIA'));

test('la nota de venta avisa que no es comprobante y no lleva datos de SUNAT', () => {
  const t = componerTicket({ ...doc, comprobante: { ...doc.comprobante, tipo: 'nota_venta', titulo: 'Nota de venta' } }, 80, false);
  const todo = textos(t).join(' ');
  expect(todo).toContain('Documento interno. No es comprobante de pago.');
  expect(todo).not.toMatch(/IGV|Representación|Resumen/);
  expect(t.some((l) => l.tipo === 'qr')).toBe(false);
});

test('tildes, eñe y signos salen en la página de códigos 850', () => {
  expect(codificar('áéíóúñÑ¿¡')).toEqual([0xa0, 0x82, 0xa1, 0xa2, 0xa3, 0xa4, 0xa5, 0xa8, 0xad]);
  expect(codificar('S/ 1')).toEqual([0x53, 0x2f, 0x20, 0x31]);
  expect(codificar('ç😀')).toEqual([0x63, 0x3f]);
  const bytes = aEscPos(componerTicket(doc, 58, false));
  expect(bytes.slice(0, 5)).toEqual([0x1b, 0x40, 0x1b, 0x74, 2]);
  expect(bytes.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)).toBe(true);
});

test('dirección de red de la ticketera', () => {
  expect(direccionRed(' 192.168.1.50 ')).toBe('lan:192.168.1.50:9100');
  expect(direccionRed('10.0.2.2:9101')).toBe('lan:10.0.2.2:9101');
  for (const mala of ['', '192.168.1', '999.1.1.1', 'impresora']) expect(direccionRed(mala)).toBeNull();
});

test('una ticketera Bluetooth encontrada se guarda con su tipo de enlace', () => {
  expect(direccionBluetooth({ address: '86:67:7A:CA:30:D8', deviceType: 'dual' })).toBe('bt:86:67:7A:CA:30:D8');
  expect(direccionBluetooth({ address: '86:67:7A:CA:30:D8', deviceType: 'ble' })).toBe('ble:86:67:7A:CA:30:D8');
});
