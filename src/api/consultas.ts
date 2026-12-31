import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useNegocio } from '@/features/negocio/useNegocio';

import type { Carta, ItemPedido, TipoAtencion } from './esquemas';
import { cartaGuardada, cotizarVenta, leerCaja, leerCarta, leerConfiguracion } from './servicios';

const REVISION_MS = 30_000;

/** Lo que se cambia en el ERP llega solo, y queda guardado para abrir sin internet. */
export const useConfiguracion = () =>
  useQuery({
    queryKey: ['configuracion'],
    queryFn: async () => {
      const configuracion = await leerConfiguracion();
      useNegocio.getState().recibir(configuracion);
      return configuracion;
    },
    refetchInterval: REVISION_MS,
  });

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
export const useCotizacion = (items: ItemPedido[], atencion: TipoAtencion) =>
  useQuery({
    queryKey: ['cotizacion', atencion, items],
    queryFn: () => cotizarVenta(items, atencion),
    enabled: items.length > 0,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: REVISION_MS,
  });
