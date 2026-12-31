import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { tema } from '@/tema/tema';

import { Icono, type NombreIcono } from './Icono';
import { Texto } from './Texto';

type Variante = 'principal' | 'secundario' | 'texto';
type Props = {
  texto: string;
  onPress: () => void;
  variante?: Variante;
  icono?: NombreIcono;
  grande?: boolean;
  deshabilitado?: boolean;
  cargando?: boolean;
  style?: StyleProp<ViewStyle>;
};

const COLOR: Record<Variante, { fondo: string; presionado: string; letra: string }> = {
  principal: { fondo: tema.color.marca, presionado: tema.color.marcaPresionada, letra: tema.color.sobreMarca },
  secundario: { fondo: tema.color.superficie, presionado: tema.color.controlSuave, letra: tema.color.tinta },
  texto: { fondo: 'transparent', presionado: tema.color.controlSuave, letra: tema.color.marca },
};

export function Boton({ texto, onPress, variante = 'principal', icono, grande, deshabilitado, cargando, style }: Props) {
  const c = COLOR[variante];
  const inactivo = !!deshabilitado || !!cargando;
  const letra = deshabilitado ? tema.color.apagado : c.letra;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: inactivo, busy: !!cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.base,
        grande && estilos.grande,
        variante === 'secundario' && estilos.borde,
        { backgroundColor: deshabilitado ? tema.color.borde : pressed ? c.presionado : c.fondo },
        style,
      ]}>
      {cargando ? (
        <ActivityIndicator color={letra} />
      ) : (
        <View style={estilos.fila}>
          {icono ? <Icono nombre={icono} color={letra} tamano={grande ? 28 : 22} /> : null}
          <Texto tipo="fuerte" tamano={grande ? 22 : 18} color={letra} numberOfLines={1} style={estilos.texto}>
            {texto}
          </Texto>
        </View>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    minHeight: tema.toque,
    borderRadius: tema.radio.medio,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grande: { minHeight: 68 },
  borde: { borderWidth: 1, borderColor: tema.color.borde },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  texto: { flexShrink: 1 },
});
