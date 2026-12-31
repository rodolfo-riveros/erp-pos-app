import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { formatearSoles } from '@/lib/dinero';
import { crearEstilos, tema } from '@/tema/tema';
import { FotoProducto } from '@/ui/FotoProducto';
import { Icono } from '@/ui/Icono';
import { Texto } from '@/ui/Texto';

import type { Tarjeta } from './carta';

type Props = { tarjeta: Tarjeta; unidades: number; onElegir: (t: Tarjeta) => void; ancha?: boolean };

export const TarjetaProducto = memo(function TarjetaProducto({ tarjeta, unidades, onElegir, ancha }: Props) {
  const { variante, disponible } = tarjeta;
  const precio = disponible ? formatearSoles(variante.precio_centimos) : 'No disponible';
  const enPedido = unidades > 0 ? `, ${unidades} en el pedido` : '';
  return (
    <Pressable
      testID={`tarjeta-${variante.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${variante.nombre}, ${precio}${enPedido}`}
      accessibilityState={{ disabled: !disponible }}
      disabled={!disponible}
      onPress={() => onElegir(tarjeta)}
      style={({ pressed }) => [
        estilos.caja,
        ancha && estilos.ancha,
        unidades > 0 && estilos.elegida,
        pressed && estilos.presionada,
        !disponible && estilos.agotada,
      ]}>
      <View style={[estilos.foto, ancha && estilos.fotoAncha, !disponible && estilos.fotoAgotada]}>
        <FotoProducto fotoUrl={variante.foto_url} ilustracion={variante.ilustracion} tamano={ancha ? 116 : 92} />
        {unidades > 0 ? (
          <View style={estilos.cuenta}>
            <Texto tipo="fuerte" tamano={15} color={tema.color.sobreTinta}>
              {unidades}
            </Texto>
          </View>
        ) : null}
      </View>
      <View style={estilos.datos}>
        <Texto
          tipo={ancha ? 'titular' : 'fuerte'}
          tamano={ancha ? 27 : 17}
          color={disponible ? tema.color.tinta : tema.color.apagado}
          numberOfLines={2}>
          {variante.nombre}
        </Texto>
        {variante.descripcion ? (
          <Texto tamano={14} color={tema.color.apagado} numberOfLines={3} style={estilos.descripcion}>
            {variante.descripcion}
          </Texto>
        ) : null}
        <View style={estilos.pie}>
          <Texto tipo="fuerte" tamano={disponible ? 18 : 15} color={disponible ? tema.color.tinta : tema.color.apagado}>
            {precio}
          </Texto>
          {disponible ? (
            <View style={estilos.mas}>
              <Icono nombre="mas" color={tema.color.sobreMarca} tamano={22} />
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
});

const estilos = crearEstilos(() => ({
  caja: {
    flex: 1,
    backgroundColor: tema.color.superficie,
    borderRadius: tema.radio.grande,
    borderWidth: 2,
    borderColor: tema.color.borde,
    overflow: 'hidden',
  },
  ancha: { flexDirection: 'row-reverse', minHeight: 176 },
  elegida: { borderColor: tema.color.marca },
  presionada: { backgroundColor: tema.color.controlSuave, transform: [{ scale: 0.98 }] },
  agotada: { backgroundColor: tema.color.controlSuave },
  foto: { height: 132, backgroundColor: tema.color.platillo },
  fotoAncha: { height: '100%', width: '48%' },
  fotoAgotada: { opacity: 0.35, backgroundColor: tema.color.borde },
  cuenta: {
    position: 'absolute',
    top: 8,
    left: 8,
    minWidth: 30,
    height: 30,
    borderRadius: 15,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tema.color.tinta,
  },
  datos: { flex: 1, padding: 12, gap: 4 },
  descripcion: { lineHeight: 18 },
  pie: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, marginTop: 'auto' },
  mas: {
    width: 40,
    height: 40,
    borderRadius: tema.radio.chico,
    backgroundColor: tema.color.marca,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
