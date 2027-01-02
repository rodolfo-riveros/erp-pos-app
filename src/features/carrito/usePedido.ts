import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Opciones, TipoAtencion } from '@/api/esquemas';

import {
  agregarLinea,
  aplicarDiferencias,
  cambiarCantidad,
  cambiarNota,
  reemplazarLinea,
  type Diferencias,
  type Linea,
} from './carrito';

const esquemaPedido = z.object({
  lineas: z.array(
    z.object({
      clave: z.string(),
      productoId: z.string(),
      varianteId: z.string(),
      opciones: z.array(z.string()),
      cantidad: z.number().int().positive(),
      nota: z.string().nullable(),
      nombre: z.string(),
      detalle: z.string(),
      esBebida: z.boolean(),
      precioUnitario: z.number().int().nonnegative(),
    }),
  ),
  sugerenciaVista: z.boolean(),
  /** null = la primera que ofrece el negocio. */
  tipoAtencion: z.enum(['aqui', 'llevar']).nullable(),
  /** null = no se preguntó todavía; "" = prefirió no darlo. */
  nombreCliente: z.string().nullable(),
});

export type Pedido = z.infer<typeof esquemaPedido>;

export const PEDIDO_VACIO: Pedido = { lineas: [], sugerenciaVista: false, tipoAtencion: null, nombreCliente: null };

/** No se pregunta: vale la primera que ofrece el negocio, salvo que el cajero la cambie. */
export const atencionDe = ({ tipoAtencion }: Pick<Pedido, 'tipoAtencion'>, { atenciones }: Opciones): TipoAtencion =>
  tipoAtencion && atenciones.includes(tipoAtencion) ? tipoAtencion : (atenciones[0] ?? 'aqui');

type Acciones = {
  agregar: (linea: Linea) => void;
  cantidad: (clave: string, cantidad: number) => void;
  nota: (clave: string, nota: string) => void;
  reemplazar: (clave: string, linea: Linea) => void;
  aceptarDiferencias: (d: Diferencias) => void;
  verSugerencia: () => void;
  atencion: (tipo: TipoAtencion) => void;
  nombrar: (nombre: string | null) => void;
  /** Reemplaza el detalle completo, por ejemplo al aceptar un dictado. */
  definir: (lineas: Linea[]) => void;
  vaciar: () => void;
};

export const usePedido = create<Pedido & Acciones>()(
  persist(
    (set) => ({
      ...PEDIDO_VACIO,
      agregar: (linea) => set((s) => ({ lineas: agregarLinea(s.lineas, linea) })),
      cantidad: (clave, cantidad) => set((s) => ({ lineas: cambiarCantidad(s.lineas, clave, cantidad) })),
      nota: (clave, nota) => set((s) => ({ lineas: cambiarNota(s.lineas, clave, nota) })),
      reemplazar: (clave, linea) => set((s) => ({ lineas: reemplazarLinea(s.lineas, clave, linea) })),
      aceptarDiferencias: (d) => set((s) => ({ lineas: aplicarDiferencias(s.lineas, d) })),
      verSugerencia: () => set({ sugerenciaVista: true }),
      atencion: (tipoAtencion) => set({ tipoAtencion }),
      nombrar: (nombre) => set({ nombreCliente: nombre === null ? null : nombre.trim() }),
      definir: (lineas) => set({ lineas }),
      vaciar: () => set(PEDIDO_VACIO),
    }),
    {
      name: 'erp-pos/pedido',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ lineas, sugerenciaVista, tipoAtencion, nombreCliente }): Pedido => ({
        lineas,
        sugerenciaVista,
        tipoAtencion,
        nombreCliente,
      }),
      // Un carrito guardado con otro formato se descarta en vez de romper la app.
      merge: (guardado, actual) => {
        const v = esquemaPedido.safeParse(guardado);
        return v.success ? { ...actual, ...v.data } : actual;
      },
    },
  ),
);
