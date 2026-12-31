import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import { create } from 'zustand';

import { enlazarCliente } from '@/api/cliente';
import { esquemaSesion, type Sesion } from '@/api/esquemas';
import { borrarCartaGuardada, ingresarConPin, vincularEquipo } from '@/api/servicios';
import { usePedido } from '@/features/carrito/usePedido';
import { useCobro } from '@/features/cobro/useCobro';
import { useImpresion } from '@/features/impresion/useImpresion';
import { useNegocio } from '@/features/negocio/useNegocio';
import { clienteConsultas } from '@/lib/consultas';

const CLAVE_EQUIPO = 'erp-pos.equipo';
const CLAVE_SESION = 'erp-pos.sesion';

const esquemaEquipo = z.object({ base: z.string(), token: z.string(), negocioId: z.string(), negocio: z.string() });
type Equipo = z.infer<typeof esquemaEquipo>;

async function leer<T>(clave: string, esquema: z.ZodType<T>): Promise<T | null> {
  try {
    const texto = await SecureStore.getItemAsync(clave);
    const v = esquema.safeParse(texto ? JSON.parse(texto) : null);
    return v.success ? v.data : null;
  } catch {
    return null;
  }
}

type EstadoSesion = {
  lista: boolean;
  equipo: Equipo | null;
  sesion: Sesion | null;
  enLinea: boolean;
  restaurar: () => Promise<void>;
  vincular: (base: string, usuario: string, clave: string, localId?: string) => Promise<void>;
  ingresar: (personaId: string, pin: string) => Promise<void>;
  /** Vuelve al PIN. El pedido en curso se conserva. */
  cambiarPersona: () => Promise<void>;
  desvincular: () => Promise<void>;
};

export const useSesion = create<EstadoSesion>()((set, get) => ({
  lista: false,
  equipo: null,
  sesion: null,
  enLinea: true,
  restaurar: async () => {
    const equipo = await leer(CLAVE_EQUIPO, esquemaEquipo);
    const sesion = equipo ? await leer(CLAVE_SESION, esquemaSesion) : null;
    if (equipo) await useNegocio.getState().restaurar();
    set({ equipo, sesion, lista: true });
  },
  vincular: async (base, usuario, clave, localId) => {
    const r = await vincularEquipo(base, usuario, clave, localId ?? null);
    const equipo: Equipo = { base, token: r.token_equipo, negocioId: r.negocio.id, negocio: r.negocio.nombre };
    await SecureStore.setItemAsync(CLAVE_EQUIPO, JSON.stringify(equipo));
    set({ equipo });
  },
  ingresar: async (personaId, pin) => {
    const { equipo } = get();
    if (!equipo) return;
    const sesion = await ingresarConPin(personaId, pin, equipo.token);
    await SecureStore.setItemAsync(CLAVE_SESION, JSON.stringify(sesion));
    set({ sesion });
  },
  cambiarPersona: async () => {
    set({ sesion: null });
    await SecureStore.deleteItemAsync(CLAVE_SESION);
  },
  desvincular: async () => {
    set({ sesion: null, equipo: null });
    // La carta y el pedido son del negocio anterior: no deben pasar al siguiente.
    usePedido.getState().vaciar();
    useCobro.getState().limpiar();
    useImpresion.getState().olvidarVentas();
    clienteConsultas.clear();
    await Promise.all([
      SecureStore.deleteItemAsync(CLAVE_SESION),
      SecureStore.deleteItemAsync(CLAVE_EQUIPO),
      borrarCartaGuardada(),
      useNegocio.getState().olvidar(),
    ]);
  },
}));

enlazarCliente({
  base: () => useSesion.getState().equipo?.base ?? null,
  token: () => useSesion.getState().sesion?.token ?? null,
  alExpirar: () => void useSesion.getState().cambiarPersona(),
  alCambiarConexion: (enLinea) => {
    if (useSesion.getState().enLinea !== enLinea) useSesion.setState({ enLinea });
  },
});
