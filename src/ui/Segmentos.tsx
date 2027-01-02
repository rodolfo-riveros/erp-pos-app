import { Pressable, View } from 'react-native';

import { crearEstilos, tema } from '@/tema/tema';

import { Texto } from './Texto';

type Props<T extends string> = { opciones: { valor: T; texto: string }[]; valor: T; onElegir: (v: T) => void };

/** Pocas opciones cortas en una sola barra. La elegida va rellena y en negrita, no solo de otro color. */
export function Segmentos<T extends string>({ opciones, valor, onElegir }: Props<T>) {
  return (
    <View style={estilos.barra} accessibilityRole="radiogroup">
      {opciones.map((o) => {
        const elegida = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityLabel={o.texto}
            accessibilityState={{ checked: elegida }}
            onPress={() => onElegir(o.valor)}
            style={({ pressed }) => [estilos.segmento, pressed && estilos.presionado, elegida && estilos.elegido]}>
            <Texto
              tipo={elegida ? 'fuerte' : 'media'}
              tamano={17}
              color={elegida ? tema.color.sobreMarca : tema.color.tinta}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {o.texto}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = crearEstilos(() => ({
  barra: { flexDirection: 'row', padding: 4, borderRadius: tema.radio.grande, backgroundColor: tema.color.controlSuave },
  segmento: {
    flex: 1,
    minHeight: tema.toque,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: tema.radio.medio,
  },
  presionado: { backgroundColor: tema.color.borde },
  elegido: { backgroundColor: tema.color.marca },
}));
