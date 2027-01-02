import type { Carta, GrupoOpciones, Producto, Variante } from '@/api/esquemas';
import { normalizar } from '@/lib/texto';

/** Una tarjeta de la carta es una variante vendible: "1/4 de pollo con papas". */
export type Tarjeta = { clave: string; producto: Producto; variante: Variante; disponible: boolean };

export function tarjetaDe(producto: Producto, variante: Variante): Tarjeta {
  return {
    clave: `${producto.id}/${variante.id}`,
    producto,
    variante,
    disponible: producto.disponible && variante.disponible,
  };
}

export function tarjetasDe(carta: Carta): Tarjeta[] {
  return carta.productos.flatMap((p) => p.variantes.map((v) => tarjetaDe(p, v)));
}

export function buscarTarjeta(carta: Carta, productoId: string, varianteId: string): Tarjeta | null {
  const producto = carta.productos.find((p) => p.id === productoId);
  const variante = producto?.variantes.find((v) => v.id === varianteId);
  return producto && variante ? tarjetaDe(producto, variante) : null;
}

export function gruposDe(producto: Producto, varianteId: string): GrupoOpciones[] {
  return producto.grupos.filter((g) => !g.variante_ids || g.variante_ids.includes(varianteId));
}

/** Solo se pregunta lo obligatorio o lo que cambia el precio. La presa no: se vende sin elegirla. */
export const gruposPorPreguntar = (producto: Producto, varianteId: string): GrupoOpciones[] =>
  gruposDe(producto, varianteId).filter((g) => g.minimo > 0 || g.opciones.some((o) => o.recargo_centimos > 0));

export const elegidasDe = (grupo: GrupoOpciones, opciones: readonly string[]): string[] =>
  grupo.opciones.map((o) => o.id).filter((id) => opciones.includes(id));

/** Primer grupo al que le faltan respuestas obligatorias, o null si no falta nada. */
export function grupoPendiente(producto: Producto, varianteId: string, opciones: readonly string[]): GrupoOpciones | null {
  return gruposDe(producto, varianteId).find((g) => elegidasDe(g, opciones).length < g.minimo) ?? null;
}

/** Con texto, busca en toda la carta (nombre y sinónimos); sin texto, filtra por categoría. */
export function filtrarTarjetas(tarjetas: readonly Tarjeta[], texto: string, categoriaId: string | null): Tarjeta[] {
  const palabras = normalizar(texto).split(' ').filter(Boolean);
  if (palabras.length === 0) {
    return tarjetas.filter((t) => categoriaId === null || t.producto.categoria_id === categoriaId);
  }
  return tarjetas.filter((t) => {
    const indice = normalizar([t.variante.nombre, t.producto.nombre, ...t.producto.sinonimos].join(' '));
    return palabras.every((p) => indice.includes(p));
  });
}
