import type { Medio, PagoNuevo } from '@/api/esquemas';
import type { Centimos } from '@/lib/dinero';

export const NOMBRE_MEDIO: Record<Medio, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', yape: 'Yape', plin: 'Plin' };
const BILLETES: Centimos[] = [1000, 2000, 5000, 10000, 20000];

export const sumarPagos = (pagos: readonly PagoNuevo[]): Centimos => pagos.reduce((s, p) => s + p.monto_centimos, 0);
export const faltaPagar = (total: Centimos, pagos: readonly PagoNuevo[]): Centimos => total - sumarPagos(pagos);
export const vueltoDe = (pagos: readonly PagoNuevo[]): Centimos =>
  pagos.reduce((s, p) => s + (p.recibido_centimos === null ? 0 : p.recibido_centimos - p.monto_centimos), 0);

/**
 * Con cuánto puede pagar el cliente. Un billete solo se sugiere si alcanza para lo que falta;
 * sobre S/ 200 se redondea con billetes de 50, 100 y 200. El monto justo va aparte ("Exacto").
 */
export function sugerirEfectivo(falta: Centimos): Centimos[] {
  if (falta <= 0) return [];
  const alcanzan = BILLETES.filter((b) => b > falta);
  if (alcanzan.length > 0) return alcanzan;
  return [...new Set([5000, 10000, 20000].map((b) => (Math.floor(falta / b) + 1) * b))];
}

/** El efectivo cubre hasta lo que falta; lo demás es vuelto. */
export function pagoEfectivo(recibido: Centimos, falta: Centimos): PagoNuevo | null {
  if (recibido <= 0 || falta <= 0) return null;
  return {
    medio: 'efectivo',
    monto_centimos: Math.min(recibido, falta),
    recibido_centimos: recibido,
    numero_operacion: null,
  };
}

/** Tarjeta, Yape y Plin no dan vuelto. `operacion` es null si el negocio no pide el número. */
export function pagoSinVuelto(
  medio: Exclude<Medio, 'efectivo'>,
  monto: Centimos | null,
  operacion: string | null,
  falta: Centimos,
): PagoNuevo | null {
  if (monto === null || monto <= 0 || monto > falta) return null;
  if (operacion !== null && !/^[A-Za-z0-9-]{3,20}$/.test(operacion)) return null;
  return { medio, monto_centimos: monto, recibido_centimos: null, numero_operacion: operacion };
}
