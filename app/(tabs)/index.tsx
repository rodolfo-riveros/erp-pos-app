import { Redirect, router, useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { esSimulado } from '@/api/cliente';
import { useCaja, useCarta, useConfiguracion } from '@/api/consultas';
import { contarUnidades, totalProvisional } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { useCobro } from '@/features/cobro/useCobro';
import { useImpresion } from '@/features/impresion/useImpresion';
import { useNegocio } from '@/features/negocio/useNegocio';
import { useSesion } from '@/features/sesion/useSesion';
import { formatearSoles } from '@/lib/dinero';
import { ANCHO_TABLETA, aplicarMarca, crearEstilos, tema } from '@/tema/tema';
import { Boton } from '@/ui/Boton';
import { FotoProducto } from '@/ui/FotoProducto';
import { Icono } from '@/ui/Icono';
import { Logo } from '@/ui/Logo';
import { Texto } from '@/ui/Texto';
import { useTostadaSi } from '@/ui/tostadas';

const ROL = { cajero: 'Cajero', tomador: 'Tomador de pedido', administrador: 'Administrador' } as const;

export default function Inicio() {
  const tableta = useWindowDimensions().width >= ANCHO_TABLETA;
  const persona = useSesion((s) => s.sesion?.persona);
  const nombre = useSesion((s) => s.equipo?.negocio ?? '');
  const negocio = useNegocio((s) => s.negocio);
  const enLinea = useSesion((s) => s.enLinea);
  const cambiarPersona = useSesion((s) => s.cambiarPersona);
  const lineas = usePedido((s) => s.lineas);
  const vaciar = usePedido((s) => s.vaciar);
  useConfiguracion();
  const caja = useCaja();
  const carta = useCarta().data; // También adelanta la descarga para que la carta abra al instante.
  const accesos = (carta?.categorias ?? []).map((categoria) => ({
    categoria,
    foto: carta?.productos.find((p) => p.categoria_id === categoria.id)?.variantes[0]?.foto_url ?? null,
  }));

  const ajustes = useImpresion((s) => s.ajustes);
  const estadoImpresora = useImpresion((s) => s.estado);
  const revisarImpresora = useImpresion((s) => s.revisar);
  // Esta pantalla sigue viva debajo de las demás: solo manda sobre la barra de estado cuando se ve.
  const enFoco = useIsFocused();
  const cobroPendiente = useCobro((s) => s.intento !== null);
  const puedeCobrar = persona?.puede_cobrar ?? false;

  useEffect(() => {
    if (enFoco && negocio) aplicarMarca(negocio.color_marca, negocio.color_acento);
  }, [enFoco, negocio]);
  useEffect(() => void revisarImpresora(), [revisarImpresora, ajustes]);

  const sinImpresora = ajustes !== null && ajustes.conexion !== 'pantalla' && estadoImpresora === 'sin_conexion';
  useTostadaSi(
    'impresora',
    enFoco && (!ajustes || sinImpresora)
      ? {
          tipo: 'aviso',
          icono: 'impresora',
          titulo: ajustes ? 'La impresora no responde' : 'Falta configurar la impresora',
          accion: { texto: 'Revisar impresora', onPress: () => router.push('/impresora') },
        }
      : null,
  );

  // Un cobro interrumpido (app cerrada, sin batería) se termina antes de cualquier otra cosa.
  if (cobroPendiente && puedeCobrar) return <Redirect href="/cobrando" />;

  const valorCaja = caja.data ? (caja.data.abierta ? 'Abierta' : 'Cerrada') : caja.isError ? 'Sin datos' : 'Consultando';
  const hayPedido = lineas.length > 0;
  const nuevo = () => {
    vaciar();
    router.push('/carta');
  };
  const confirmarNuevo = () =>
    Alert.alert('¿Empezar un pedido nuevo?', 'Se borrará el pedido que está en curso.', [
      { text: 'Volver', style: 'cancel' },
      { text: 'Empezar de nuevo', style: 'destructive', onPress: nuevo },
    ]);

  return (
    <SafeAreaView style={estilos.fondo} edges={['top', 'left', 'right']}>
      <StatusBar style={enFoco ? 'light' : 'dark'} />
      <View style={[estilos.cuerpo, tableta && estilos.cuerpoTableta]}>
        <View style={[estilos.portada, tableta && estilos.portadaTableta]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {negocio?.portada_url ? <FotoProducto fotoUrl={negocio.portada_url} ilustracion={null} tamano={200} /> : null}
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="sombra" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={tema.color.tinta} stopOpacity={0.72} />
                  <Stop offset="0.45" stopColor={tema.color.tinta} stopOpacity={0.12} />
                  <Stop offset="1" stopColor={tema.color.tinta} stopOpacity={0.88} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#sombra)" />
            </Svg>
          </View>
          <View style={estilos.marca}>
            {negocio?.logo_url ? <Logo url={negocio.logo_url} /> : null}
            <Texto tipo="titular" tamano={28} color={tema.color.sobreMarca} numberOfLines={1} style={estilos.flexible}>
              {negocio?.nombre ?? nombre}
            </Texto>
            {persona ? (
              <Boton
                icono="persona"
                texto={persona.nombre}
                onPress={() => void cambiarPersona()}
                style={estilos.persona}
              />
            ) : null}
          </View>
          <Texto tipo="titular" tamano={tableta ? 68 : 50} color={tema.color.sobreMarca} style={estilos.lema}>
            {negocio?.lema ?? '¿Qué va a pedir?'}
          </Texto>
        </View>

        <ScrollView style={estilos.panel} contentContainerStyle={estilos.panelContenido}>
          {hayPedido ? (
            <>
              <Boton
                grande
                texto={`Continuar pedido, ${formatearSoles(totalProvisional(lineas))}`}
                onPress={() => router.push('/carta')}
              />
              <Boton
                variante="secundario"
                icono="mas"
                texto="Nuevo pedido"
                onPress={confirmarNuevo}
              />
              <Texto color={tema.color.apagado}>Hay {contarUnidades(lineas)} en el pedido en curso.</Texto>
            </>
          ) : (
            <Boton grande icono="mas" texto="Nuevo pedido" onPress={nuevo} style={estilos.nuevo} />
          )}

          {enLinea ? null : <Texto color={tema.color.aviso}>Sin internet: puede armar el pedido, pero no cobrar.</Texto>}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Caja: ${valorCaja}`}
            onPress={() => router.push('/caja')}
            style={({ pressed }) => [estilos.caja, pressed && { backgroundColor: tema.color.controlSuave }]}>
            <Icono nombre="caja" tamano={24} />
            <Texto tipo="fuerte" style={estilos.flexible}>
              Caja
            </Texto>
            <Texto tipo="fuerte">{valorCaja}</Texto>
            <View style={estilos.girado}>
              <Icono nombre="atras" tamano={18} color={tema.color.apagado} />
            </View>
          </Pressable>

          {accesos.length > 0 ? (
            <View style={estilos.carta}>
              <Texto tipo="fuerte" tamano={20}>
                Directo a la carta
              </Texto>
              <View style={estilos.accesos}>
                {accesos.map(({ categoria, foto }) => (
                  <Pressable
                    key={categoria.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver ${categoria.nombre}`}
                    onPress={() => router.push({ pathname: '/carta', params: { categoria: categoria.id } })}
                    style={({ pressed }) => [estilos.acceso, pressed && { borderColor: tema.color.marca }]}>
                    <View style={estilos.fotoAcceso}>
                      <FotoProducto fotoUrl={foto} ilustracion={null} tamano={64} />
                    </View>
                    <Texto tipo="fuerte" tamano={16} numberOfLines={2} style={estilos.nombreAcceso}>
                      {categoria.nombre}
                    </Texto>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          <Texto tamano={14} color={tema.color.apagado}>
            {[persona ? ROL[persona.rol] : null, esSimulado ? 'Servidor simulado' : null].filter(Boolean).join('. ')}
          </Texto>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const estilos = crearEstilos(() => ({
  fondo: { flex: 1, backgroundColor: tema.color.tinta },
  cuerpo: { flex: 1 },
  cuerpoTableta: { flexDirection: 'row' },
  flexible: { flex: 1 },
  portada: { height: 300, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14, overflow: 'hidden', backgroundColor: tema.color.marca },
  portadaTableta: { height: 'auto', flex: 1.1, paddingHorizontal: 32, paddingTop: 20, paddingBottom: 32 },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  persona: { backgroundColor: tema.color.marcaPresionada, paddingHorizontal: 16 },
  lema: { marginTop: 'auto', maxWidth: '86%' },
  panel: { flex: 1, backgroundColor: tema.color.fondo },
  panelContenido: { padding: 20, gap: 14, flexGrow: 1 },
  nuevo: { minHeight: 84 },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 16,
    borderRadius: tema.radio.medio,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
  },
  girado: { transform: [{ rotate: '180deg' }] },
  carta: { gap: 10 },
  accesos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  acceso: {
    flexBasis: '46%',
    flexGrow: 1,
    borderRadius: tema.radio.medio,
    borderWidth: 2,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
    overflow: 'hidden',
  },
  fotoAcceso: { height: 92, backgroundColor: tema.color.platillo },
  nombreAcceso: { padding: 10 },
}));
