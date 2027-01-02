import { Pressable, View } from 'react-native';

import { crearEstilos, tema } from '@/tema/tema';

import { Icono } from './Icono';
import { Texto } from './Texto';

type Opcion<T extends string> = { valor: T; texto: string; detalle?: string; /** En fila, ocupa todo el ancho. */ ancha?: boolean };
type Props<T extends string> = {
  opciones: Opcion<T>[];
  valor: T | null;
  onElegir: (v: T) => void;
  /** En fila para pocas opciones cortas; en columna para opciones con detalle. */
  fila?: boolean;
};

/** Elección única. La opción marcada lleva visto y borde grueso, no solo color. */
export function Seleccion<T extends string>({ opciones, valor, onElegir, fila }: Props<T>) {
  return (
    <View style={fila ? estilos.fila : estilos.columna} accessibilityRole="radiogroup">
      {opciones.map((o) => {
        const marcada = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityLabel={o.detalle ? `${o.texto}, ${o.detalle}` : o.texto}
            accessibilityState={{ checked: marcada }}
            onPress={() => onElegir(o.valor)}
            style={({ pressed }) => [
              estilos.opcion,
              fila && estilos.enFila,
              fila && o.ancha && estilos.ancha,
              marcada && estilos.marcada,
              pressed && estilos.presionada,
            ]}>
            <View style={fila ? estilos.textoFila : estilos.texto}>
              <Texto tipo="fuerte" tamano={fila ? 17 : 21} numberOfLines={1}>
                {o.texto}
              </Texto>
              {o.detalle ? (
                <Texto tamano={15} color={tema.color.apagado}>
                  {o.detalle}
                </Texto>
              ) : null}
            </View>
            {marcada ? <Icono nombre="listo" tamano={fila ? 18 : 28} color={tema.color.marca} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = crearEstilos(() => ({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  columna: { gap: 12 },
  opcion: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: tema.radio.medio,
    borderWidth: 2,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
  },
  enFila: { minHeight: 60, flexGrow: 1, flexBasis: '44%', justifyContent: 'center', paddingHorizontal: 10 },
  ancha: { flexBasis: '100%' },
  marcada: { borderColor: tema.color.marca },
  presionada: { backgroundColor: tema.color.controlSuave },
  texto: { flex: 1 },
  textoFila: { flexShrink: 1 },
}));
