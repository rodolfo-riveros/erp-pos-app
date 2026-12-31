import { Pressable } from 'react-native';

import { crearEstilos, tema } from '@/tema/tema';

import { Icono, type NombreIcono } from './Icono';

type Props = { icono: NombreIcono; etiqueta: string; onPress: () => void; suave?: boolean; color?: string };

export function BotonIcono({ icono, etiqueta, onPress, suave, color }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.base,
        suave && estilos.suave,
        pressed && { backgroundColor: tema.color.borde },
      ]}>
      <Icono nombre={icono} tamano={suave ? 22 : 28} color={color} />
    </Pressable>
  );
}

const estilos = crearEstilos(() => ({
  base: {
    width: tema.toque,
    height: tema.toque,
    borderRadius: tema.radio.medio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suave: { backgroundColor: tema.color.controlSuave, borderRadius: tema.radio.chico },
}));
