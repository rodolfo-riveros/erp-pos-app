import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSesion } from '@/features/sesion/useSesion';
import { crearEstilos, tema } from '@/tema/tema';

import { BotonIcono } from './BotonIcono';
import { Icono, type NombreIcono } from './Icono';
import { Texto } from './Texto';
import { quitarTostada, tostada, useTostadas, type TipoTostada, type Tostada } from './tostadas';

const estiloDe = (): Record<TipoTostada, { color: string; fondo: string; icono: NombreIcono; ms: number }> => ({
  exito: { color: tema.color.exito, fondo: tema.color.fondoExito, icono: 'listo', ms: 4_000 },
  aviso: { color: tema.color.aviso, fondo: tema.color.fondoAviso, icono: 'aviso', ms: 8_000 },
  error: { color: tema.color.error, fondo: tema.color.fondoError, icono: 'aviso', ms: 10_000 },
});

function Tarjeta({ tostada: t }: { tostada: Tostada }) {
  const [entrada] = useState(() => new Animated.Value(0));
  const { color, fondo, icono, ms } = estiloDe()[t.tipo];

  useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [entrada]);
  useEffect(() => {
    const reloj = setTimeout(() => quitarTostada(t.id), ms);
    return () => clearTimeout(reloj);
  }, [t, ms]);

  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion={t.tipo === 'error' ? 'assertive' : 'polite'}
      style={[
        estilos.tarjeta,
        { opacity: entrada, transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }] },
      ]}>
      <View style={[estilos.icono, { backgroundColor: fondo }]}>
        <Icono nombre={t.icono ?? icono} tamano={24} color={color} />
      </View>
      <View style={estilos.textos}>
        <Texto tipo="fuerte">{t.titulo}</Texto>
        {t.detalle ? (
          <Texto tamano={15} color={tema.color.apagado}>
            {t.detalle}
          </Texto>
        ) : null}
        {t.accion ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.accion.texto}
            onPress={() => {
              quitarTostada(t.id);
              t.accion?.onPress();
            }}
            style={({ pressed }) => [estilos.accion, pressed && estilos.presionada]}>
            <Texto tipo="fuerte" color={tema.color.marca}>
              {t.accion.texto}
            </Texto>
          </Pressable>
        ) : null}
      </View>
      <BotonIcono icono="cerrar" etiqueta="Cerrar aviso" onPress={() => quitarTostada(t.id)} />
    </Animated.View>
  );
}

/** Todos los avisos de la app salen aquí. Empujan la pantalla hacia abajo: nunca tapan un monto ni un botón. */
export function ZonaTostadas() {
  const lista = useTostadas((s) => s.lista);
  const { top } = useSafeAreaInsets();
  const enLinea = useSesion((s) => s.enLinea);
  const antes = useRef(enLinea);

  useEffect(() => {
    if (antes.current === enLinea) return;
    antes.current = enLinea;
    if (enLinea) tostada({ id: 'red', tipo: 'exito', icono: 'internet', titulo: 'Conexión recuperada' });
    else
      tostada({
        id: 'red',
        tipo: 'aviso',
        icono: 'sinInternet',
        titulo: 'Sin conexión',
        detalle: 'Puede armar el pedido y queda guardado, pero todavía no cobre.',
      });
  }, [enLinea]);

  if (lista.length === 0) return null;
  return (
    <View style={[estilos.zona, { paddingTop: top + 8 }]}>
      <StatusBar style="dark" />
      {lista.map((t) => (
        <Tarjeta key={t.id} tostada={t} />
      ))}
    </View>
  );
}

const estilos = crearEstilos(() => ({
  zona: { paddingHorizontal: 12, paddingBottom: 4, alignItems: 'center', gap: 8, backgroundColor: tema.color.fondo },
  tarjeta: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingLeft: 14,
    paddingVertical: 8,
    borderRadius: tema.radio.medio,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
    elevation: 2,
  },
  icono: { width: 40, height: 40, borderRadius: 20, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, gap: 2, paddingTop: 8, minHeight: 56 },
  accion: { minHeight: tema.toque, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 16 },
  presionada: { opacity: 0.6 },
}));
