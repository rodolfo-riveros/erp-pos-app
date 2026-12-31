import { ErrorApi } from '@/api/errores';
import type { PagoNuevo, Venta, VentaNueva } from '@/api/esquemas';

/**
 * Un intento de cobro. Las claves se crean una sola vez y se guardan en el equipo ANTES de llamar
 * al servidor: así, pase lo que pase, repetir el intento nunca crea otra venta ni otro pago.
 */
export type Intento = {
  venta: VentaNueva;
  claveVenta: string;
  pagos: { pago: PagoNuevo; clave: string }[];
  ventaId: string | null;
};

export function crearIntento(venta: VentaNueva, pagos: readonly PagoNuevo[], uuid: () => string): Intento {
  return { venta, claveVenta: uuid(), pagos: pagos.map((pago) => ({ pago, clave: uuid() })), ventaId: null };
}

export type ServicioVentas = {
  crear: (venta: VentaNueva, clave: string) => Promise<Venta>;
  pagar: (ventaId: string, pago: PagoNuevo, clave: string) => Promise<Venta>;
  leer: (ventaId: string) => Promise<Venta>;
};

/** Se puede llamar tantas veces como haga falta hasta que termine. */
export async function ejecutarIntento(
  intento: Intento,
  servicio: ServicioVentas,
  alCrear: (ventaId: string) => Promise<void>,
): Promise<Venta> {
  let venta: Venta;
  if (intento.ventaId) {
    // Hubo una respuesta dudosa: primero se pregunta cómo quedó la venta.
    venta = await servicio.leer(intento.ventaId);
  } else {
    venta = await servicio.crear(intento.venta, intento.claveVenta);
    await alCrear(venta.id);
  }
  for (const { pago, clave } of intento.pagos) {
    if (venta.estado !== 'esperando_pago') break;
    venta = await servicio.pagar(venta.id, pago, clave);
  }
  if (venta.estado !== 'pagada') throw new ErrorApi(409, 'pago_incompleto', 'El pago no completó el total.');
  return venta;
}

/**
 * Dudoso = no se sabe si el servidor lo procesó; hay que insistir con las mismas claves.
 * Solo un rechazo claro (4xx) sobre una venta aún no creada permite volver a cobrar.
 */
export function esDudoso(error: unknown): boolean {
  if (error instanceof ErrorApi) return error.estado >= 500 || error.estado === 401 || error.estado === 408 || error.estado === 429;
  return true;
}
