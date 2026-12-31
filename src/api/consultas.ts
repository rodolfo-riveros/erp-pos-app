import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import type { Carta, ItemPedido } from './esquemas';
import { cartaGuardada, cotizarVenta, leerCaja, leerCarta, leerConfiguracion } from './servicios';

const REVISION_MS = 30_000;

export const useConfiguracion = () => useQuery({ queryKey: ['configuracion'], queryFn: leerConfiguracion });

/** También sirve de latido: mantiene al día el estado «En línea». */
export const useCaja = () => useQuery({ queryKey: ['caja'], queryFn: leerCaja, refetchInterval: REVISION_MS });

/** Muestra la carta guardada mientras llega la del servidor, y la mantiene si no hay red. */
export function useCarta() {
  const consultas = useQueryClient();
  useEffect(() => {
    let vigente = true;
    void cartaGuardada().then((copia) => {
      if (vigente && copia && !consultas.getQueryData(['carta'])) {
        consultas.setQueryData<Carta>(['carta'], copia.carta, { updatedAt: 1 });
      }
    });
    return () => {
      vigente = false;
    };
  }, [consultas]);
  return useQuery({ queryKey: ['carta'], queryFn: leerCarta, refetchInterval: REVISION_MS });
}

/** Totales definitivos. Siempre se piden de nuevo: nunca se cobra con una cotización guardada. */
export const useCotizacion = (items: ItemPedido[]) =>
  useQuery({
    queryKey: ['cotizacion', items],
    queryFn: () => cotizarVenta(items),
    enabled: items.length > 0,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: REVISION_MS,
  });
