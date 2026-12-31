import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { usePedido } from '@/features/carrito/usePedido';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { Pantalla } from '@/ui/Pantalla';

export default function Nota() {
  const { clave = '' } = useLocalSearchParams<{ clave: string }>();
  const linea = usePedido((s) => s.lineas.find((l) => l.clave === clave));
  const guardar = usePedido((s) => s.nota);
  const [texto, setTexto] = useState(linea?.nota ?? '');

  const listo = () => {
    guardar(clave, texto);
    router.back();
  };

  return (
    <Pantalla angosta titulo="Nota" contexto={linea?.nombre} onAtras={() => router.back()}>
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        <Campo
          etiqueta="Indicación para este producto"
          placeholder="Sin ensalada, bien dorado"
          value={texto}
          onChangeText={setTexto}
          maxLength={80}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={listo}
        />
        <Boton grande texto="Guardar nota" onPress={listo} />
      </ScrollView>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({ cuerpo: { padding: 20, gap: 16 } });
