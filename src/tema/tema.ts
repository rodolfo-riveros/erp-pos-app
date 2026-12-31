/**
 * Marca del negocio. Para otro negocio se cambia este archivo (o se agrega otro tema):
 * ningún componente escribe colores a mano.
 */
export const tema = {
  color: {
    marca: '#A01822',
    marcaPresionada: '#7F111A',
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
    acento: '#D9A441',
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
} as const;

/** Desde este ancho el pedido queda fijo a la derecha (tableta horizontal). */
export const ANCHO_TABLETA = 840;
/** Ancho máximo de preguntas y formularios en pantallas grandes. */
export const ANCHO_LECTURA = 640;
