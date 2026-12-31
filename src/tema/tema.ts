import { StyleSheet } from 'react-native';
import { create } from 'zustand';

export const MARCA_INICIAL = { marca: '#A01822', acento: '#D9A441' };

/**
 * Ningún componente escribe colores a mano. `marca` y `acento` los elige cada negocio en el ERP
 * (App móvil) y llegan con aplicarMarca; el resto es igual para todos.
 */
export const tema = {
  color: {
    marca: MARCA_INICIAL.marca,
    marcaPresionada: oscurecer(MARCA_INICIAL.marca),
    sobreMarca: '#FFFFFF',
    fondo: '#F7F4EF',
    superficie: '#FFFFFF',
    platillo: '#F3E4D2',
    borde: '#E7DFD5',
    controlSuave: '#F1EBE3',
    tinta: '#1F1A17',
    sobreTinta: '#FFFFFF',
    sobreTintaSuave: '#D8CEC4',
    apagado: '#6A5F57',
    aviso: '#7A4B00',
    fondoAviso: '#FFF1D6',
    exito: '#1B6B3C',
    fondoExito: '#E6F4EA',
    /** Fijo: en un negocio de marca verde, un error no puede verse verde. */
    error: '#A01822',
    fondoError: '#FBE7E6',
    acento: MARCA_INICIAL.acento,
  },
  radio: { chico: 10, medio: 14, grande: 18 },
  /** Alto mínimo de todo lo que se toca: uso de pie, con una mano y con prisa. */
  toque: 56,
  letra: {
    titular: 'SofiaSansCondensed_800ExtraBold',
    normal: 'SofiaSans_400Regular',
    media: 'SofiaSans_600SemiBold',
    fuerte: 'SofiaSans_700Bold',
  },
};

/** Cambia con cada marca: la raíz se vuelve a montar y todo toma los colores nuevos. */
export const useVersionTema = create<{ version: number }>()(() => ({ version: 0 }));

/** Llamar solo donde volver a montar la app no interrumpe nada: al abrir, en el PIN y en Inicio. */
export function aplicarMarca(marca: string, acento: string): void {
  if (tema.color.marca === marca && tema.color.acento === acento) return;
  Object.assign(tema.color, { marca, marcaPresionada: oscurecer(marca), acento });
  useVersionTema.setState((s) => ({ version: s.version + 1 }));
}

function oscurecer(color: string): string {
  const canal = (i: number) => Math.round(parseInt(color.slice(i, i + 2), 16) * 0.78).toString(16).padStart(2, '0');
  return `#${canal(1)}${canal(3)}${canal(5)}`;
}

type Hoja = Parameters<typeof StyleSheet.create>[0];

/** Como StyleSheet.create, para hojas con colores: se rehace cuando cambia la marca. */
export function crearEstilos<T extends Hoja>(crear: () => T & Hoja): T {
  let hoja: Readonly<T> | null = null;
  let hecha = -1;
  return new Proxy({} as T, {
    get(_, nombre) {
      const { version } = useVersionTema.getState();
      if (!hoja || hecha !== version) {
        hoja = StyleSheet.create<T>(crear());
        hecha = version;
      }
      return hoja[nombre as keyof T];
    },
  });
}

/** Desde este ancho el pedido queda fijo a la derecha (tableta horizontal). */
export const ANCHO_TABLETA = 840;
/** Ancho máximo de preguntas y formularios en pantallas grandes. */
export const ANCHO_LECTURA = 640;
