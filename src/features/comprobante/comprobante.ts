import type { ComprobantePedido, TipoComprobante } from '@/api/esquemas';
import { dniValido, rucValido } from '@/lib/documentos';
import type { Centimos } from '@/lib/dinero';

/** Sobre este total la boleta exige documento de identidad (sección 5.5 del requerimiento). */
export const LIMITE_BOLETA_SIN_DOCUMENTO: Centimos = 70_000;

export const AVISO_NOTA_VENTA = 'Documento interno. No es comprobante de pago.';

export const NOMBRE_COMPROBANTE: Record<TipoComprobante, string> = {
  boleta: 'Boleta',
  factura: 'Factura',
  nota_venta: 'Nota de venta',
};

export type DatosComprobante = { tipo: TipoComprobante; numero: string; nombre: string; direccion: string };
export const COMPROBANTE_INICIAL: DatosComprobante = { tipo: 'boleta', numero: '', nombre: '', direccion: '' };

/** Devuelve qué falta corregir, o null si ya se puede cobrar. */
export function errorComprobante(d: DatosComprobante, total: Centimos): string | null {
  if (d.tipo === 'nota_venta') return null;
  if (d.tipo === 'factura') {
    if (d.numero.length !== 11) return 'El RUC tiene 11 dígitos.';
    if (!rucValido(d.numero)) return 'El RUC no es válido. Revise los números.';
    return d.nombre.trim() ? null : 'Escriba la razón social.';
  }
  if (!d.numero) return total > LIMITE_BOLETA_SIN_DOCUMENTO ? 'Sobre S/ 700.00 el DNI es obligatorio.' : null;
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
