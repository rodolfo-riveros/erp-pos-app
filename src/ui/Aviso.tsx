import { View, type StyleProp, type ViewStyle } from 'react-native';

import { crearEstilos, tema } from '@/tema/tema';

import { Boton } from './Boton';
import { Icono, type NombreIcono } from './Icono';
import { Texto } from './Texto';

type Props = {
  titulo: string;
  lineas?: string[];
  icono?: NombreIcono;
  accion?: { texto: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
};

export function Aviso({ titulo, lineas = [], icono = 'aviso', accion, style }: Props) {
  return (
    <View style={[estilos.caja, style]} accessibilityLiveRegion="polite">
      <View style={estilos.fila}>
        <Icono nombre={icono} color={tema.color.aviso} />
        <View style={estilos.textos}>
          <Texto tipo="fuerte" color={tema.color.aviso}>
            {titulo}
          </Texto>
          {lineas.map((l) => (
            <Texto key={l} tamano={15}>
              {l}
            </Texto>
          ))}
        </View>
      </View>
      {accion ? <Boton variante="secundario" texto={accion.texto} onPress={accion.onPress} /> : null}
    </View>
  );
}

const estilos = crearEstilos(() => ({
  caja: { backgroundColor: tema.color.fondoAviso, borderRadius: tema.radio.medio, padding: 14, gap: 12 },
  fila: { flexDirection: 'row', gap: 12 },
  textos: { flex: 1, gap: 2 },
}));
