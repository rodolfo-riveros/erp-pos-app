import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useCarta } from '@/api/consultas';
import { crearLinea } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { buscarTarjeta, gruposPorPreguntar } from '@/features/carta/carta';
import { PreguntaOpcion } from '@/features/preguntas/PreguntaOpcion';
import { Aviso } from '@/ui/Aviso';
import { Cargando, Pantalla } from '@/ui/Pantalla';

/** Al tocar un producto con opciones que cambian su precio, una pregunta por pantalla. */
export default function Opciones() {
  const { producto = '', variante = '' } = useLocalSearchParams<{ producto: string; variante: string }>();
  const carta = useCarta();
  const agregar = usePedido((s) => s.agregar);
  /** Lo elegido en cada pregunta ya respondida. */
  const [respuestas, setRespuestas] = useState<string[][]>([]);

  const tarjeta = carta.data ? buscarTarjeta(carta.data, producto, variante) : null;
  const grupos = tarjeta ? gruposPorPreguntar(tarjeta.producto, tarjeta.variante.id) : [];
  const grupo = grupos[respuestas.length];

  const elegir = (opciones: string[]) => {
    if (!tarjeta) return;
    const nuevas = [...respuestas, opciones];
    if (nuevas.length < grupos.length) {
      setRespuestas(nuevas);
      return;
    }
    agregar(crearLinea(tarjeta, nuevas.flat()));
    router.back();
  };

  const atras = () => (respuestas.length > 0 ? setRespuestas(respuestas.slice(0, -1)) : router.back());

  return (
    <Pantalla angosta onAtras={atras} contexto={tarjeta?.variante.nombre}>
      {tarjeta && grupo ? (
        <PreguntaOpcion key={grupo.id} grupo={grupo} onElegir={elegir} />
      ) : carta.data ? (
        <ScrollView contentContainerStyle={estilos.aviso}>
          <Aviso
            titulo={tarjeta ? 'Este producto cambió' : 'Este producto ya no está en la carta'}
            accion={{ texto: 'Volver a la carta', onPress: () => router.back() }}
          />
        </ScrollView>
      ) : (
        <Cargando texto="Un momento" />
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({ aviso: { padding: 16 } });
