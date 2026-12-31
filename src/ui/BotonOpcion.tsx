import { Pressable, StyleSheet, View } from 'react-native';

import { tema } from '@/tema/tema';

import { FotoProducto } from './FotoProducto';
import { Texto } from './Texto';

type Props = {
  texto: string;
  detalle?: string | null;
  fotoUrl?: string | null;
  ilustracion?: string | null;
  onPress: () => void;
};

/** Respuesta grande de una pregunta. Al tocarla se avanza sola: no hay paso de confirmar. */
export function BotonOpcion({ texto, detalle, fotoUrl = null, ilustracion = null, onPress }: Props) {
  const conImagen = !!fotoUrl || !!ilustracion;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detalle ? `${texto}, ${detalle}` : texto}
      onPress={onPress}
      style={({ pressed }) => [estilos.caja, pressed && estilos.presionada]}>
      <View style={estilos.textos}>
        <Texto tipo="titular" tamano={32}>
          {texto}
        </Texto>
        {detalle ? (
          <Texto tipo="fuerte" tamano={19}>
            {detalle}
          </Texto>
        ) : null}
      </View>
      {conImagen ? (
        <View style={estilos.foto}>
          <FotoProducto fotoUrl={fotoUrl} ilustracion={ilustracion} tamano={112} />
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  caja: {
    flexGrow: 1,
    flexBasis: 128,
    maxHeight: 220,
    flexDirection: 'row',
    borderRadius: tema.radio.grande,
    borderWidth: 2,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
    overflow: 'hidden',
  },
  presionada: { borderColor: tema.color.marca, backgroundColor: tema.color.controlSuave },
  textos: { flex: 1, justifyContent: 'center', padding: 20, gap: 6 },
  foto: { width: '46%', backgroundColor: tema.color.platillo },
});
