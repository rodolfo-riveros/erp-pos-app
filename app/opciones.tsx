import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useCarta } from '@/api/consultas';
import { crearLinea } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { buscarTarjeta, grupoPendiente } from '@/features/carta/carta';
import { PreguntaOpcion } from '@/features/preguntas/PreguntaOpcion';
import { Aviso } from '@/ui/Aviso';
import { Cargando, Pantalla } from '@/ui/Pantalla';

/** Al tocar un producto que necesita elección (presa, sabor…), una pregunta por pantalla. */
export default function Opciones() {
  const { producto = '', variante = '' } = useLocalSearchParams<{ producto: string; variante: string }>();
  const carta = useCarta();
  const agregar = usePedido((s) => s.agregar);
  const [elegidas, setElegidas] = useState<string[]>([]);

  const tarjeta = carta.data ? buscarTarjeta(carta.data, producto, variante) : null;
  const grupo = tarjeta ? grupoPendiente(tarjeta.producto, tarjeta.variante.id, elegidas) : null;

  const elegir = (opcionId: string) => {
    if (!tarjeta || !grupo) return;
    const nuevas = [...elegidas, opcionId];
    if (grupoPendiente(tarjeta.producto, tarjeta.variante.id, nuevas)) {
      setElegidas(nuevas);
      return;
    }
    agregar(crearLinea(tarjeta, nuevas));
    router.back();
  };

  const atras = () => (elegidas.length > 0 ? setElegidas(elegidas.slice(0, -1)) : router.back());

  return (
    <Pantalla angosta onAtras={atras} contexto={tarjeta?.variante.nombre}>
      {tarjeta && grupo ? (
        <PreguntaOpcion grupo={grupo} onElegir={elegir} />
      ) : carta.data && !tarjeta ? (
        <ScrollView contentContainerStyle={estilos.aviso}>
          <Aviso titulo="Este producto ya no está en la carta" accion={{ texto: 'Volver a la carta', onPress: () => router.back() }} />
        </ScrollView>
      ) : (
        <Cargando texto="Un momento" />
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({ aviso: { padding: 16 } });
