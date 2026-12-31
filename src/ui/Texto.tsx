import { StyleSheet, Text, type TextProps } from 'react-native';

import { tema } from '@/tema/tema';

type Tipo = 'titular' | 'normal' | 'media' | 'fuerte';
type Props = TextProps & { tipo?: Tipo; tamano?: number; color?: string };

export function Texto({ tipo = 'normal', tamano = 16, color = tema.color.tinta, style, ...resto }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={1.3}
      style={[
        estilos[tipo],
        { fontSize: tamano, lineHeight: Math.round(tamano * (tipo === 'titular' ? 1.06 : 1.3)), color },
        style,
      ]}
      {...resto}
    />
  );
}

const estilos = StyleSheet.create({
  titular: { fontFamily: tema.letra.titular, letterSpacing: -0.2 },
  normal: { fontFamily: tema.letra.normal },
  media: { fontFamily: tema.letra.media },
  fuerte: { fontFamily: tema.letra.fuerte },
});
