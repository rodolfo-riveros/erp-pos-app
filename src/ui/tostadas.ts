import { useEffect } from 'react';
import { create } from 'zustand';

import type { NombreIcono } from './Icono';

export type TipoTostada = 'exito' | 'aviso' | 'error';
export type Tostada = {
  id: string;
  tipo: TipoTostada;
  titulo: string;
  detalle?: string;
  icono?: NombreIcono;
  accion?: { texto: string; onPress: () => void };
};

const MAXIMO = 3;
let numero = 0;

export const useTostadas = create<{ lista: Tostada[] }>(() => ({ lista: [] }));

/** Con `id`, la nueva reemplaza a la anterior en vez de apilarse. */
export function tostada(datos: Omit<Tostada, 'id'> & { id?: string }): string {
  const id = datos.id ?? `t${(numero += 1)}`;
  useTostadas.setState(({ lista }) => ({
    // Una copia nueva reinicia su tiempo aunque diga lo mismo.
    lista: [...lista.filter((t) => t.id !== id && t.titulo !== datos.titulo), { ...datos, id }].slice(-MAXIMO),
  }));
  return id;
}

export function quitarTostada(id: string): void {
  if (useTostadas.getState().lista.some((t) => t.id === id)) {
    useTostadas.setState(({ lista }) => ({ lista: lista.filter((t) => t.id !== id) }));
  }
}

/** Avisa cada vez que el problema aparece o cambia, y se retira cuando se resuelve o se sale de la pantalla. */
export function useTostadaSi(id: string, datos: Omit<Tostada, 'id'> | null): void {
  const { tipo, titulo, detalle, icono } = datos ?? {};
  const accion = datos?.accion;
  const textoAccion = accion?.texto;
  useEffect(() => {
    if (!tipo || !titulo) return;
    tostada({ id, tipo, titulo, detalle, icono, accion });
    return () => quitarTostada(id);
    // La acción cambia en cada dibujo; basta con su texto para saber si es otra.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, tipo, titulo, detalle, icono, textoAccion]);
}
