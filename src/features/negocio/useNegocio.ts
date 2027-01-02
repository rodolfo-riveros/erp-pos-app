import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { create } from 'zustand';

import { esquemaNegocio, esquemaOpciones, type Negocio, type Opciones } from '@/api/esquemas';
import { MARCA_INICIAL, aplicarMarca } from '@/tema/tema';

const CLAVE = 'erp-pos/negocio';
const OPCIONES_INICIALES: Opciones = {
  atenciones: ['aqui', 'llevar'],
  dictado: true,
  pedir_nombre: false,
  sugerir_bebidas: false,
  pedir_operacion: false,
};
const esquemaCopia = z.object({ negocio: esquemaNegocio, opciones: esquemaOpciones });

type EstadoNegocio = {
  negocio: Negocio | null;
  opciones: Opciones;
  /** Copia del equipo: la app abre con la marca del negocio aunque no haya internet. */
  restaurar: () => Promise<void>;
  recibir: (nuevo: { negocio: Negocio; opciones?: Opciones }) => void;
  olvidar: () => Promise<void>;
};

/** Lo que el negocio decide en el ERP (App móvil): su marca y qué pregunta la app. */
export const useNegocio = create<EstadoNegocio>()((set, get) => ({
  negocio: null,
  opciones: OPCIONES_INICIALES,
  restaurar: async () => {
    try {
      const copia = esquemaCopia.safeParse(JSON.parse((await AsyncStorage.getItem(CLAVE)) ?? 'null'));
      if (!copia.success) return;
      set(copia.data);
      aplicarMarca(copia.data.negocio.color_marca, copia.data.negocio.color_acento);
    } catch {
      // Sin copia, la app abre con la marca inicial.
    }
  },
  recibir: ({ negocio, opciones = get().opciones }) => {
    set({ negocio, opciones });
    AsyncStorage.setItem(CLAVE, JSON.stringify({ negocio, opciones })).catch(() => {});
  },
  olvidar: async () => {
    set({ negocio: null, opciones: OPCIONES_INICIALES });
    aplicarMarca(MARCA_INICIAL.marca, MARCA_INICIAL.acento);
    await AsyncStorage.removeItem(CLAVE);
  },
}));
