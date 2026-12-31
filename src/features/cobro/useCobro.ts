import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { esquemaPagoNuevo, esquemaVentaNueva } from '@/api/esquemas';
import { COMPROBANTE_INICIAL, type DatosComprobante } from '@/features/comprobante/comprobante';

import type { Intento } from './cobrar';

const esquemaIntento = z.object({
  venta: esquemaVentaNueva,
  claveVenta: z.string(),
  pagos: z.array(z.object({ pago: esquemaPagoNuevo, clave: z.string() })),
  ventaId: z.string().nullable(),
});

type Estado = {
  comprobante: DatosComprobante;
  /** Cobro sin terminar. Se guarda en el equipo para retomarlo aunque la app se cierre. */
  intento: Intento | null;
  leido: boolean;
  elegir: (cambio: Partial<DatosComprobante>) => void;
  empezar: (intento: Intento) => void;
  ventaCreada: (id: string) => void;
  limpiar: () => void;
};

export const useCobro = create<Estado>()(
  persist(
    (set) => ({
      comprobante: COMPROBANTE_INICIAL,
      intento: null,
      leido: false,
      elegir: (cambio) => set((s) => ({ comprobante: { ...s.comprobante, ...cambio } })),
      empezar: (intento) => set({ intento }),
      ventaCreada: (id) => set((s) => (s.intento ? { intento: { ...s.intento, ventaId: id } } : s)),
      limpiar: () => set({ intento: null, comprobante: COMPROBANTE_INICIAL }),
    }),
    {
      name: 'erp-pos/cobro',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ intento: s.intento }),
      merge: (guardado, actual) => {
        const v = z.object({ intento: esquemaIntento.nullable() }).safeParse(guardado);
        return { ...actual, intento: v.success ? v.data.intento : null };
      },
      onRehydrateStorage: () => () => useCobro.setState({ leido: true }),
    },
  ),
);
