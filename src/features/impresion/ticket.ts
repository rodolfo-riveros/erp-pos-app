import type { DocumentoImpresion } from '@/api/esquemas';
import { AVISO_NOTA_VENTA } from '@/features/comprobante/comprobante';
import { NOMBRE_MEDIO } from '@/features/cobro/pagos';
import { formatearSoles, formatearTasa } from '@/lib/dinero';
import { fechaHoraLima } from '@/lib/fechas';

export type AnchoPapel = 58 | 80;
export const COLUMNAS: Record<AnchoPapel, number> = { 58: 32, 80: 48 };

/** El mismo ticket sirve para la ticketera y para la vista en pantalla. */
export type LineaTicket =
  | { tipo: 'texto'; texto: string; centro: boolean; negrita: boolean; escala: 1 | 2 | 4 }
  | { tipo: 'qr'; contenido: string };

export function partir(texto: string, ancho: number): string[] {
  const lineas: string[] = [];
  let actual = '';
  for (let palabra of texto.trim().split(/\s+/)) {
    while (palabra.length > ancho) {
      if (actual) lineas.push(actual);
      actual = '';
      lineas.push(palabra.slice(0, ancho));
      palabra = palabra.slice(ancho);
    }
    if (!actual) actual = palabra;
    else if (actual.length + 1 + palabra.length <= ancho) actual += ` ${palabra}`;
    else {
      lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

/** Texto a la izquierda y monto a la derecha; si no entra, el texto baja a otra línea. */
export function dosColumnas(izquierda: string, derecha: string, ancho: number): string[] {
  const espacio = ancho - derecha.length - 1;
  const partes = partir(izquierda, espacio);
  return partes.map((p, i) => (i === 0 ? p.padEnd(ancho - derecha.length) + derecha : p));
}

export function componerTicket(d: DocumentoImpresion, papel: AnchoPapel, copia: boolean): LineaTicket[] {
  const ancho = COLUMNAS[papel];
  const t: LineaTicket[] = [];
  const poner = (texto: string, o: { centro?: boolean; negrita?: boolean; escala?: 1 | 2 | 4 } = {}) => {
    const escala = o.escala ?? 1;
    const lineas = o.centro || escala > 1 ? partir(texto, Math.floor(ancho / escala)) : [texto];
    for (const l of lineas) t.push({ tipo: 'texto', texto: l, centro: !!o.centro, negrita: !!o.negrita, escala });
  };
  const libre = (texto: string) => partir(texto, ancho).forEach((l) => poner(l));
  const columnas = (a: string, b: string, negrita = false) => dosColumnas(a, b, ancho).forEach((l) => poner(l, { negrita }));
  const raya = () => poner('-'.repeat(ancho));
  const esNota = d.comprobante.tipo === 'nota_venta';

  if (copia) poner('COPIA', { centro: true, negrita: true, escala: 2 });
  poner(d.negocio.nombre_comercial, { centro: true, negrita: true, escala: 2 });
  poner(d.negocio.razon_social, { centro: true });
  poner(`RUC ${d.negocio.ruc}`, { centro: true });
  poner(d.negocio.direccion, { centro: true });
  raya();
  poner(d.comprobante.titulo, { centro: true, negrita: true });
  poner(d.comprobante.serie_numero, { centro: true, negrita: true });
  if (esNota) poner(AVISO_NOTA_VENTA, { centro: true, negrita: true });
  poner(fechaHoraLima(d.comprobante.emitido_en), { centro: true });
  raya();
  if (d.cliente) {
    libre(`Cliente: ${d.cliente.nombre}`);
    libre(`${d.cliente.documento_tipo.toUpperCase()}: ${d.cliente.documento_numero}`);
    if (d.cliente.direccion) libre(`Dirección: ${d.cliente.direccion}`);
    raya();
  }
  for (const i of d.items) {
    columnas(`${i.cantidad} x ${i.descripcion}`, formatearSoles(i.importe_centimos));
    if (i.detalle) libre(`  ${i.detalle}`);
    if (i.nota) libre(`  Nota: ${i.nota}`);
  }
  raya();
  if (!esNota) {
    columnas('Base', formatearSoles(d.base_centimos));
    columnas(`IGV ${formatearTasa(d.tasa_pb)}`, formatearSoles(d.impuesto_centimos));
  }
  columnas('TOTAL', formatearSoles(d.total_centimos), true);
  libre(`Son: ${d.total_en_letras}`);
  raya();
  for (const p of d.pagos) columnas(NOMBRE_MEDIO[p.medio], formatearSoles(p.monto_centimos));
  if (d.vuelto_centimos > 0) {
    const efectivo = d.pagos.reduce((x, p) => x + (p.medio === 'efectivo' ? p.monto_centimos : 0), 0);
    columnas('Efectivo recibido', formatearSoles(efectivo + d.vuelto_centimos));
    columnas('Vuelto', formatearSoles(d.vuelto_centimos));
  }
  if (!esNota && d.qr) t.push({ tipo: 'qr', contenido: d.qr });
  if (!esNota && d.resumen_firma) poner(`Resumen: ${d.resumen_firma}`, { centro: true });
  if (!esNota) poner(d.leyenda, { centro: true });
  raya();
  poner('Pedido', { centro: true, negrita: true, escala: 2 });
  poner(String(d.numero_pedido), { centro: true, negrita: true, escala: 4 });
  poner([d.nombre_cliente, d.tipo_atencion === 'llevar' ? 'Para llevar' : 'Para comer aquí'].filter(Boolean).join(', '), {
    centro: true,
    negrita: true,
  });
  if (d.mensaje) {
    raya();
    poner(d.mensaje, { centro: true });
  }
  if (copia) poner('COPIA', { centro: true, negrita: true });
  return t;
}

export function ticketDePrueba(papel: AnchoPapel): LineaTicket[] {
  const l = (texto: string, centro = false, escala: 1 | 2 = 1): LineaTicket => ({ tipo: 'texto', texto, centro, negrita: escala > 1, escala });
  const ancho = COLUMNAS[papel];
  return [
    l('Prueba', true, 2),
    l('-'.repeat(ancho)),
    l('Tildes: á é í ó ú Á É Í Ó Ú'),
    l('Eñes: ñ Ñ. Signos: ¿? ¡!'),
    ...dosColumnas(`Papel de ${papel} mm`, 'S/ 1,234.50', ancho).map((x) => l(x)),
    { tipo: 'qr', contenido: 'prueba' },
  ];
}
