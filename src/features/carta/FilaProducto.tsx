import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { formatearSoles } from '@/lib/dinero';
import { crearEstilos, tema } from '@/tema/tema';
import { Icono } from '@/ui/Icono';
import { Texto } from '@/ui/Texto';

import type { Tarjeta } from './carta';

type Props = { tarjeta: Tarjeta; unidades: number; onElegir: (t: Tarjeta) => void };

/** Un producto de la carta, sin foto: tocar la fila lo agrega. */
export const FilaProducto = memo(function FilaProducto({ tarjeta, unidades, onElegir }: Props) {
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
        estilos.fila,
        unidades > 0 && estilos.elegida,
        pressed && estilos.presionada,
        !disponible && estilos.agotada,
      ]}>
      <View style={estilos.datos}>
        <Texto tipo="fuerte" tamano={18} color={disponible ? tema.color.tinta : tema.color.apagado} numberOfLines={2}>
          {variante.nombre}
        </Texto>
        {variante.descripcion ? (
          <Texto tamano={14} color={tema.color.apagado} numberOfLines={1}>
            {variante.descripcion}
          </Texto>
        ) : null}
      </View>
      <Texto tipo="fuerte" tamano={disponible ? 18 : 15} color={disponible ? tema.color.tinta : tema.color.apagado}>
        {precio}
      </Texto>
      {disponible ? (
        <View style={[estilos.mas, unidades > 0 && estilos.cuenta]}>
          {unidades > 0 ? (
            <Texto tipo="fuerte" tamano={18} color={tema.color.sobreTinta}>
              {unidades}
            </Texto>
          ) : (
            <Icono nombre="mas" color={tema.color.sobreMarca} tamano={22} />
          )}
        </View>
      ) : null}
    </Pressable>
  );
});

const estilos = crearEstilos(() => ({
  fila: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: tema.radio.medio,
    borderWidth: 2,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
  },
  elegida: { borderColor: tema.color.marca },
  presionada: { backgroundColor: tema.color.controlSuave },
  agotada: { backgroundColor: tema.color.controlSuave },
  datos: { flex: 1, gap: 2 },
  mas: {
    minWidth: 40,
    height: 40,
    paddingHorizontal: 6,
    borderRadius: tema.radio.chico,
    backgroundColor: tema.color.marca,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cuenta: { backgroundColor: tema.color.tinta },
}));
