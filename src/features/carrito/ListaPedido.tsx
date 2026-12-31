import { router } from 'expo-router';
import { View } from 'react-native';

import { formatearSoles } from '@/lib/dinero';
import { crearEstilos, tema } from '@/tema/tema';
import { Boton } from '@/ui/Boton';
import { BotonIcono } from '@/ui/BotonIcono';
import { FotoProducto } from '@/ui/FotoProducto';
import { Texto } from '@/ui/Texto';

import type { Linea } from './carrito';
import { usePedido } from './usePedido';

function FilaPedido({ linea }: { linea: Linea }) {
  const cantidad = usePedido((s) => s.cantidad);
  const cambiar = (n: number) => cantidad(linea.clave, n);
  return (
    <View style={estilos.linea}>
      <View style={estilos.fila}>
        <View style={estilos.foto}>
          <FotoProducto fotoUrl={linea.fotoUrl} ilustracion={linea.ilustracion} tamano={46} />
        </View>
        <View style={estilos.datos}>
          <Texto tipo="fuerte" tamano={17}>
            {linea.nombre}
          </Texto>
          {linea.detalle ? (
            <Texto tamano={15} color={tema.color.apagado}>
              {linea.detalle}
            </Texto>
          ) : null}
          {linea.nota ? (
            <Texto tamano={15} color={tema.color.apagado}>
              Nota: {linea.nota}
            </Texto>
          ) : null}
        </View>
        <Texto tipo="fuerte" tamano={17}>
          {formatearSoles(linea.precioUnitario * linea.cantidad)}
        </Texto>
      </View>
      <View style={estilos.controles}>
        <Boton
          variante="texto"
          icono="nota"
          texto={linea.nota ? 'Editar nota' : 'Nota'}
          onPress={() => router.push({ pathname: '/nota', params: { clave: linea.clave } })}
          style={estilos.nota}
        />
        <BotonIcono
          suave
          icono={linea.cantidad === 1 ? 'cerrar' : 'menos'}
          etiqueta={linea.cantidad === 1 ? `Quitar ${linea.nombre}` : `Uno menos de ${linea.nombre}`}
          onPress={() => cambiar(linea.cantidad - 1)}
        />
        <Texto tipo="titular" tamano={26} style={estilos.cantidad} accessibilityLabel={`Cantidad ${linea.cantidad}`}>
          {linea.cantidad}
        </Texto>
        <BotonIcono suave icono="mas" etiqueta={`Uno más de ${linea.nombre}`} onPress={() => cambiar(linea.cantidad + 1)} />
      </View>
    </View>
  );
}

export function ListaPedido() {
  const lineas = usePedido((s) => s.lineas);
  if (lineas.length === 0) {
    return (
      <View style={estilos.vacio}>
        <Texto tipo="fuerte" tamano={18}>
          Pedido vacío
        </Texto>
        <Texto color={tema.color.apagado}>Toque un producto para agregarlo.</Texto>
      </View>
    );
  }
  return (
    <View style={estilos.lista}>
      {lineas.map((l, i) => (
        <View key={l.clave} style={i > 0 && estilos.separador}>
          <FilaPedido linea={l} />
        </View>
      ))}
    </View>
  );
}

const estilos = crearEstilos(() => ({
  lista: {
    backgroundColor: tema.color.superficie,
    borderRadius: tema.radio.grande,
    borderWidth: 1,
    borderColor: tema.color.borde,
    paddingHorizontal: 14,
  },
  separador: { borderTopWidth: 1, borderTopColor: tema.color.borde },
  linea: { paddingVertical: 12, gap: 6 },
  fila: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  foto: {
    width: 56,
    height: 56,
    borderRadius: tema.radio.chico,
    backgroundColor: tema.color.platillo,
    overflow: 'hidden',
  },
  datos: { flex: 1, gap: 1 },
  controles: { flexDirection: 'row', alignItems: 'center' },
  nota: { marginRight: 'auto', paddingHorizontal: 8 },
  cantidad: { minWidth: 48, textAlign: 'center' },
  vacio: { padding: 24, gap: 4, alignItems: 'center' },
}));
