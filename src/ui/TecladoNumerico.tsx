import { Pressable, View } from 'react-native';

import { crearEstilos, tema } from '@/tema/tema';

import { Icono } from './Icono';
import { Texto } from './Texto';

const FILAS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', 'borrar']] as const;

type Props = { onDigito: (d: string) => void; onBorrar: () => void; deshabilitado?: boolean };

export function TecladoNumerico({ onDigito, onBorrar, deshabilitado }: Props) {
  return (
    <View style={estilos.teclado}>
      {FILAS.map((fila) => (
        <View key={fila.join()} style={estilos.fila}>
          {fila.map((t) =>
            t === '' ? (
              <View key="vacio" style={estilos.hueco} />
            ) : (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityLabel={t === 'borrar' ? 'Borrar' : t}
                disabled={deshabilitado}
                onPress={() => (t === 'borrar' ? onBorrar() : onDigito(t))}
                style={({ pressed }) => [estilos.tecla, pressed && estilos.presionada, deshabilitado && estilos.apagada]}>
                {t === 'borrar' ? <Icono nombre="borrar" tamano={28} /> : <Texto tipo="titular" tamano={32}>{t}</Texto>}
              </Pressable>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const estilos = crearEstilos(() => ({
  teclado: { gap: 10 },
  fila: { flexDirection: 'row', gap: 10 },
  hueco: { flex: 1 },
  tecla: {
    flex: 1,
    height: 68,
    borderRadius: tema.radio.medio,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionada: { backgroundColor: tema.color.borde },
  apagada: { opacity: 0.45 },
}));
