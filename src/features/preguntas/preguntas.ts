import type { Carta, GrupoOpciones, Opciones } from '@/api/esquemas';
import type { Linea } from '@/features/carrito/carrito';
import type { Pedido } from '@/features/carrito/usePedido';
import { buscarTarjeta, grupoPendiente, type Tarjeta } from '@/features/carta/carta';

export type Pregunta =
  | { tipo: 'opcion'; linea: Linea; tarjeta: Tarjeta; grupo: GrupoOpciones }
  | { tipo: 'sugerencia'; bebidas: Tarjeta[] }
  | { tipo: 'atencion' }
  | { tipo: 'nombre' };

/** Bebidas a ofrecer: ninguna si el pedido ya lleva una o si no quedan disponibles. */
export function bebidasSugeridas(pedido: Pick<Pedido, 'lineas'>, carta: Carta): Tarjeta[] {
  if (pedido.lineas.some((l) => l.esBebida)) return [];
  return carta.sugerencia_bebidas
    .map((s) => buscarTarjeta(carta, s.producto_id, s.variante_id))
    .filter((t): t is Tarjeta => t !== null && t.disponible)
    .slice(0, 3);
}

/** Decide la siguiente pregunta, o null si ya se puede mostrar el resumen. */
export function siguientePregunta(pedido: Pedido, carta: Carta, opciones: Opciones): Pregunta | null {
  for (const linea of pedido.lineas) {
    const tarjeta = buscarTarjeta(carta, linea.productoId, linea.varianteId);
    const grupo = tarjeta && grupoPendiente(tarjeta.producto, linea.varianteId, linea.opciones);
    if (tarjeta && grupo) return { tipo: 'opcion', linea, tarjeta, grupo };
  }
  if (opciones.sugerir_bebidas && !pedido.sugerenciaVista) {
    const bebidas = bebidasSugeridas(pedido, carta);
    if (bebidas.length > 0) return { tipo: 'sugerencia', bebidas };
  }
  if (pedido.tipoAtencion === null && opciones.atenciones.length > 1) return { tipo: 'atencion' };
  if (opciones.pedir_nombre && pedido.nombreCliente === null) return { tipo: 'nombre' };
  return null;
}
