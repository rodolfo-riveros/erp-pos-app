import { Pressable, View } from 'react-native';

import { crearEstilos, tema } from '@/tema/tema';

import { FotoProducto } from './FotoProducto';
import { Icono } from './Icono';
import { Texto } from './Texto';

type Props = {
  texto: string;
  detalle?: string | null;
  fotoUrl?: string | null;
  ilustracion?: string | null;
  /** Solo si se pueden elegir varias: la marcada lleva visto y borde, no solo color. */
  marcada?: boolean;
  onPress: () => void;
};

/** Respuesta grande de una pregunta. Si se elige una sola, al tocarla se avanza. */
export function BotonOpcion({ texto, detalle, fotoUrl = null, ilustracion = null, marcada, onPress }: Props) {
  const conImagen = !!fotoUrl || !!ilustracion;
  return (
    <Pressable
      accessibilityRole={marcada === undefined ? 'button' : 'checkbox'}
      accessibilityState={marcada === undefined ? undefined : { checked: marcada }}
      accessibilityLabel={detalle ? `${texto}, ${detalle}` : texto}
      onPress={onPress}
      style={({ pressed }) => [estilos.caja, marcada && estilos.marcada, pressed && estilos.presionada]}>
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
      {marcada ? (
        <View style={estilos.visto}>
          <Icono nombre="listo" tamano={32} color={tema.color.marca} />
        </View>
      ) : null}
      {conImagen ? (
        <View style={estilos.foto}>
          <FotoProducto fotoUrl={fotoUrl} ilustracion={ilustracion} tamano={112} />
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = crearEstilos(() => ({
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
  marcada: { borderColor: tema.color.marca },
  visto: { justifyContent: 'center', paddingHorizontal: 20 },
  presionada: { borderColor: tema.color.marca, backgroundColor: tema.color.controlSuave },
  textos: { flex: 1, justifyContent: 'center', padding: 20, gap: 6 },
  foto: { width: '46%', backgroundColor: tema.color.platillo },
}));
