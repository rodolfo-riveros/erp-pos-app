import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { esquemaImpresion, esquemaVenta, type DocumentoImpresion, type Venta } from '@/api/esquemas';
import { informarImpresion } from '@/api/servicios';

import { crearImpresora, type AjustesImpresora } from './impresora';
import { componerTicket } from './ticket';

const MAXIMO_RECIENTES = 20;

const esquemaReciente = z.object({ documento: esquemaImpresion, venta: esquemaVenta, impreso: z.boolean() });
export type Reciente = z.infer<typeof esquemaReciente>;

const esquemaGuardado = z.object({
  ajustes: z
    .object({ conexion: z.enum(['pantalla', 'red', 'bluetooth']), direccion: z.string(), nombre: z.string(), papel: z.union([z.literal(58), z.literal(80)]) })
    .nullable(),
  recientes: z.array(esquemaReciente),
});

type Estado = z.infer<typeof esquemaGuardado> & {
  estado: 'sin_probar' | 'lista' | 'sin_conexion' | 'imprimiendo';
  configurar: (ajustes: AjustesImpresora | null) => void;
  revisar: () => Promise<void>;
  /** Guarda los datos de impresión en el equipo: permite reimprimir sin internet. */
  recordar: (documento: DocumentoImpresion, venta: Venta) => void;
  actualizarVenta: (venta: Venta) => void;
  /** Imprime el comprobante. Desde la segunda vez sale con «COPIA». Lanza si la ticketera falla. */
  imprimir: (ventaId: string) => Promise<void>;
  olvidarVentas: () => void;
};

export const useImpresion = create<Estado>()(
  persist(
    (set, get) => ({
      ajustes: null,
      recientes: [],
      estado: 'sin_probar',
      configurar: (ajustes) => set({ ajustes, estado: 'sin_probar' }),
      revisar: async () => {
        const { ajustes, estado } = get();
        if (!ajustes || estado === 'imprimiendo') return;
        const nuevo = await crearImpresora(ajustes).estado();
        // Si mientras tanto cambió la configuración o empezó a imprimir, este resultado ya no vale.
        if (get().ajustes === ajustes && get().estado !== 'imprimiendo') set({ estado: nuevo === 'lista' ? 'lista' : 'sin_conexion' });
      },
      recordar: (documento, venta) =>
        set((s) =>
          s.recientes.some((r) => r.venta.id === venta.id)
            ? s
            : { recientes: [{ documento, venta, impreso: false }, ...s.recientes].slice(0, MAXIMO_RECIENTES) },
        ),
      actualizarVenta: (venta) =>
        set((s) => ({ recientes: s.recientes.map((r) => (r.venta.id === venta.id ? { ...r, venta } : r)) })),
      imprimir: async (ventaId) => {
        const { ajustes, recientes, estado } = get();
        const r = recientes.find((x) => x.venta.id === ventaId);
        if (!r) throw new Error('No se encontró el comprobante en este equipo.');
        if (!ajustes) throw new Error('Configure la impresora para imprimir.');
        if (estado === 'imprimiendo') return;
        set({ estado: 'imprimiendo' });
        const copia = r.impreso;
        try {
          await crearImpresora(ajustes).imprimir(componerTicket(r.documento, ajustes.papel, copia));
          set((s) => ({
            estado: 'lista',
            recientes: s.recientes.map((x) => (x.venta.id === ventaId ? { ...x, impreso: true } : x)),
          }));
          informarImpresion(ventaId, true, copia).catch(() => {});
        } catch {
          set({ estado: 'sin_conexion' });
          informarImpresion(ventaId, false, copia).catch(() => {});
          throw new Error('La ticketera no respondió. Revise que esté encendida y con papel.');
        }
      },
      olvidarVentas: () => set({ recientes: [] }),
    }),
    {
      name: 'erp-pos/impresion',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ ajustes, recientes }) => ({ ajustes, recientes }),
      merge: (guardado, actual) => {
        const v = esquemaGuardado.safeParse(guardado);
        return v.success ? { ...actual, ...v.data } : actual;
      },
    },
  ),
);
