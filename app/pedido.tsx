import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { ListaPedido } from '@/features/carrito/ListaPedido';
import { totalProvisional } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { formatearSoles } from '@/lib/dinero';
import { crearEstilos, tema } from '@/tema/tema';
import { Boton } from '@/ui/Boton';
import { Pantalla } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';

/** Detalle del pedido en teléfono. En tableta va fijo al lado de la carta. */
export default function PedidoPantalla() {
  const lineas = usePedido((s) => s.lineas);
  return (
    <Pantalla angosta titulo="Pedido" onAtras={() => router.back()}>
      <ScrollView contentContainerStyle={estilos.cuerpo}>
        <ListaPedido />
      </ScrollView>
      <View style={estilos.pie}>
        <View style={estilos.total}>
          <Texto tipo="fuerte" tamano={18}>
            Total
          </Texto>
          <Texto tipo="titular" tamano={42}>
            {formatearSoles(totalProvisional(lineas))}
          </Texto>
        </View>
        <Boton grande texto="Seguir agregando" onPress={() => router.back()} />
      </View>
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
  cuerpo: { padding: 16 },
  pie: { padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: tema.color.borde, backgroundColor: tema.color.superficie },
  total: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
}));
