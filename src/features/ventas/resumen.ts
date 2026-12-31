import type { Caja } from '@/api/esquemas';
import type { Reciente } from '@/features/impresion/useImpresion';

export type ResumenTurno = { total: number; ventas: number; promedio: number };

export function resumenTurno(turno: NonNullable<Caja['turno']>): ResumenTurno {
  const total = turno.ventas_por_comprobante.reduce((s, v) => s + v.total_centimos, 0);
  const ventas = turno.ventas_por_comprobante.reduce((s, v) => s + v.cantidad, 0);
  return { total, ventas, promedio: ventas === 0 ? 0 : Math.round(total / ventas) };
}

/** Productos más vendidos en los pedidos guardados en este equipo, sin contar los anulados. */
export function masPedidos(recientes: readonly Reciente[], maximo = 5): { nombre: string; cantidad: number }[] {
  const cuenta = new Map<string, number>();
  for (const { venta, documento } of recientes) {
    if (venta.estado === 'anulada') continue;
    for (const i of documento.items) cuenta.set(i.descripcion, (cuenta.get(i.descripcion) ?? 0) + i.cantidad);
  }
  return [...cuenta]
    .map(([nombre, cantidad]) => ({ nombre, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, maximo);
}
