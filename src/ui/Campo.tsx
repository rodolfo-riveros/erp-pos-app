import { TextInput, View, type TextInputProps } from 'react-native';

import { crearEstilos, tema } from '@/tema/tema';

import { Texto } from './Texto';

type Props = TextInputProps & { etiqueta: string; error?: string | null };

export function Campo({ etiqueta, error, style, ...resto }: Props) {
  return (
    <View style={estilos.grupo}>
      <Texto tipo="media">{etiqueta}</Texto>
      <TextInput
        accessibilityLabel={etiqueta}
        placeholderTextColor={tema.color.apagado}
        selectionColor={tema.color.marca}
        maxFontSizeMultiplier={1.3}
        style={[estilos.campo, error ? estilos.conError : null, style]}
        {...resto}
      />
      {error ? (
        <Texto tipo="media" tamano={15} color={tema.color.error} accessibilityLiveRegion="polite">
          {error}
        </Texto>
      ) : null}
    </View>
  );
}

const estilos = crearEstilos(() => ({
  grupo: { gap: 6 },
  campo: {
    minHeight: 60,
    borderRadius: tema.radio.medio,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
    paddingHorizontal: 16,
    fontFamily: tema.letra.media,
    fontSize: 18,
    color: tema.color.tinta,
  },
  conError: { borderColor: tema.color.error, borderWidth: 2 },
}));
