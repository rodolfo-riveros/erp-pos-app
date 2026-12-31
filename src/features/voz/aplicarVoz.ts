import type { Carta } from '@/api/esquemas';
import { agregarLinea, cambiarCantidad, crearLinea, type Linea } from '@/features/carrito/carrito';
import { buscarTarjeta } from '@/features/carta/carta';

import type { ResultadoVoz } from './interpretar';

/**
 * Lleva al carrito una propuesta que el cajero ya confirmó.
 * `elegidas[i]` es la tarjeta que tocó para la parte no entendida número i.
 */
export function aplicarVoz(
  r: ResultadoVoz,
  elegidas: Readonly<Record<number, string>>,
  lineas: readonly Linea[],
  carta: Carta,
): Linea[] {
  const pedidas = [
    ...r.lineas,
    ...r.noEntendido.flatMap((n, i) => {
      const [productoId, varianteId] = (elegidas[i] ?? '').split('/');
      if (!productoId || !varianteId) return [];
      const suyas = carta.productos.find((p) => p.id === productoId)?.grupos.flatMap((g) => g.opciones.map((o) => o.id)) ?? [];
      return [{ productoId, varianteId, cantidad: n.cantidad, opciones: suyas.filter((o) => n.opciones?.includes(o)), nota: n.nota }];
    }),
  ];
  let nuevas = [...lineas];
  for (const p of pedidas) {
    if (r.accion === 'agregar') {
      const tarjeta = buscarTarjeta(carta, p.productoId, p.varianteId);
      if (!tarjeta?.disponible) continue;
      nuevas = agregarLinea(nuevas, crearLinea(tarjeta, p.opciones, p.cantidad, p.nota));
      continue;
    }
    // «quita el cuarto de pierna» solo toca las líneas con esa opción.
    const iguales = nuevas.filter(
      (l) => l.productoId === p.productoId && l.varianteId === p.varianteId && p.opciones.every((o) => l.opciones.includes(o)),
    );
    if (r.accion === 'cambiar_cantidad') {
      if (iguales[0]) nuevas = cambiarCantidad(nuevas, iguales[0].clave, p.cantidad);
      continue;
    }
    let porQuitar = p.cantidad;
    for (const l of iguales) {
      const quitar = Math.min(porQuitar, l.cantidad);
      nuevas = cambiarCantidad(nuevas, l.clave, l.cantidad - quitar);
      porQuitar -= quitar;
    }
  }
  return nuevas;
}
