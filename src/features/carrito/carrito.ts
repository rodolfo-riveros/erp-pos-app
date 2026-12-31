import type { Cotizacion, ItemPedido } from '@/api/esquemas';
import { gruposDe, type Tarjeta } from '@/features/carta/carta';
import type { Centimos } from '@/lib/dinero';

export type Linea = {
  clave: string;
  productoId: string;
  varianteId: string;
  opciones: string[];
  cantidad: number;
  nota: string | null;
  // Lo que el cajero vio al agregar. Si el servidor cotiza distinto, se avisa antes de cobrar.
  nombre: string;
  detalle: string;
  ilustracion: string | null;
  fotoUrl: string | null;
  esBebida: boolean;
  precioUnitario: Centimos;
};

export const CANTIDAD_MAXIMA = 99;

function claveDe(l: Pick<Linea, 'productoId' | 'varianteId' | 'opciones' | 'nota'>): string {
  return JSON.stringify([l.productoId, l.varianteId, [...l.opciones].sort(), l.nota ?? '']);
}

export function crearLinea(tarjeta: Tarjeta, opciones: readonly string[], cantidad = 1, nota?: string): Linea {
  const { producto, variante } = tarjeta;
  const elegidas = gruposDe(producto, variante.id)
    .flatMap((g) => g.opciones)
    .filter((o) => opciones.includes(o.id));
  const base = { productoId: producto.id, varianteId: variante.id, opciones: elegidas.map((o) => o.id), nota: nota?.trim() || null };
  return {
    ...base,
    clave: claveDe(base),
    cantidad,
    nombre: variante.nombre,
    detalle: elegidas.map((o) => o.nombre).join(', '),
    ilustracion: elegidas.find((o) => o.ilustracion)?.ilustracion ?? variante.ilustracion,
    fotoUrl: elegidas.find((o) => o.foto_url)?.foto_url ?? variante.foto_url,
    esBebida: producto.es_bebida,
    precioUnitario: variante.precio_centimos + elegidas.reduce((s, o) => s + o.recargo_centimos, 0),
  };
}

const limitar = (n: number) => Math.min(CANTIDAD_MAXIMA, n);

/** Junta las líneas iguales. La que llega trae el precio más reciente. */
export function agregarLinea(lineas: readonly Linea[], nueva: Linea): Linea[] {
  const igual = lineas.find((l) => l.clave === nueva.clave);
  if (!igual) return [...lineas, nueva];
  return lineas.map((l) => (l === igual ? { ...nueva, cantidad: limitar(l.cantidad + nueva.cantidad) } : l));
}

export function cambiarCantidad(lineas: readonly Linea[], clave: string, cantidad: number): Linea[] {
  if (cantidad <= 0) return lineas.filter((l) => l.clave !== clave);
  return lineas.map((l) => (l.clave === clave ? { ...l, cantidad: limitar(cantidad) } : l));
}

/** Cambia una línea sin moverla de lugar; si queda igual a otra, las junta. */
export function reemplazarLinea(lineas: readonly Linea[], clave: string, cambio: Linea): Linea[] {
  const nueva = { ...cambio, clave: claveDe(cambio) };
  const otra = lineas.find((l) => l.clave === nueva.clave && l.clave !== clave);
  if (otra) return agregarLinea(lineas.filter((l) => l.clave !== clave), nueva);
  return lineas.map((l) => (l.clave === clave ? nueva : l));
}

export function cambiarNota(lineas: readonly Linea[], clave: string, nota: string): Linea[] {
  const linea = lineas.find((l) => l.clave === clave);
  if (!linea) return [...lineas];
  return reemplazarLinea(lineas, clave, { ...linea, nota: nota.trim() || null });
}

export const contarUnidades = (lineas: readonly Linea[]) => lineas.reduce((s, l) => s + l.cantidad, 0);
export const totalProvisional = (lineas: readonly Linea[]): Centimos =>
  lineas.reduce((s, l) => s + l.precioUnitario * l.cantidad, 0);

export function aItems(lineas: readonly Linea[]): ItemPedido[] {
  return lineas.map((l) => ({
    producto_id: l.productoId,
    variante_id: l.varianteId,
    cantidad: l.cantidad,
    opciones: l.opciones,
    nota: l.nota,
  }));
}

export type Diferencias = {
  agotados: Linea[];
  cambios: { linea: Linea; precioNuevo: Centimos }[];
};

/** Compara lo que vio el cajero con lo que manda el servidor. Los items vienen en el mismo orden. */
export function compararCotizacion(lineas: readonly Linea[], cotizacion: Cotizacion): Diferencias {
  const d: Diferencias = { agotados: [], cambios: [] };
  lineas.forEach((linea, i) => {
    const item = cotizacion.items[i];
    if (!item || !item.disponible) d.agotados.push(linea);
    else if (item.precio_unitario_centimos !== linea.precioUnitario)
      d.cambios.push({ linea, precioNuevo: item.precio_unitario_centimos });
  });
  return d;
}

/** Aplica lo que el cajero aceptó: quita lo agotado y toma los precios nuevos. */
export function aplicarDiferencias(lineas: readonly Linea[], d: Diferencias): Linea[] {
  const agotadas = new Set(d.agotados.map((l) => l.clave));
  const precios = new Map(d.cambios.map((c) => [c.linea.clave, c.precioNuevo]));
  return lineas
    .filter((l) => !agotadas.has(l.clave))
    .map((l) => ({ ...l, precioUnitario: precios.get(l.clave) ?? l.precioUnitario }));
}
