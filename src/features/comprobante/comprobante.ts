import type { ComprobantePedido, TipoComprobante } from '@/api/esquemas';
import { dniValido, rucValido } from '@/lib/documentos';

export const AVISO_NOTA_VENTA = 'Documento interno. No es comprobante de pago.';

export const NOMBRE_COMPROBANTE: Record<TipoComprobante, string> = {
  boleta: 'Boleta',
  factura: 'Factura',
  nota_venta: 'Nota de venta',
};

/** Como se muestran: la nota de venta primero, porque es la más usada. */
export const ORDEN_COMPROBANTES: TipoComprobante[] = ['nota_venta', 'boleta', 'factura'];

export type DatosComprobante = { tipo: TipoComprobante; numero: string; nombre: string; direccion: string };
export const COMPROBANTE_INICIAL: DatosComprobante = { tipo: 'nota_venta', numero: '', nombre: '', direccion: '' };

/** Devuelve qué falta corregir, o null si ya se puede cobrar. La boleta siempre pide DNI; la nota de venta, nada. */
export function errorComprobante(d: DatosComprobante): string | null {
  if (d.tipo === 'nota_venta') return null;
  if (d.tipo === 'factura') {
    if (d.numero.length !== 11) return 'El RUC tiene 11 dígitos.';
    if (!rucValido(d.numero)) return 'El RUC no es válido. Revise los números.';
    return d.nombre.trim() ? null : 'Escriba la razón social.';
  }
  if (!dniValido(d.numero)) return 'El DNI tiene 8 dígitos.';
  return d.nombre.trim() ? null : 'Escriba el nombre del cliente.';
}

export function aComprobante(d: DatosComprobante): ComprobantePedido {
  const conDocumento = d.tipo !== 'nota_venta' && d.numero !== '';
  return {
    tipo: d.tipo,
    documento_tipo: conDocumento ? (d.tipo === 'factura' ? 'ruc' : 'dni') : null,
    documento_numero: conDocumento ? d.numero : null,
    nombre: conDocumento ? d.nombre.trim() : null,
    direccion: conDocumento && d.direccion.trim() ? d.direccion.trim() : null,
  };
}
