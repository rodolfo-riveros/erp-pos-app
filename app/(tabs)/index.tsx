import { Redirect, router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { esSimulado } from '@/api/cliente';
import { useCaja, useCarta, useConfiguracion } from '@/api/consultas';
import { contarUnidades, totalProvisional } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { useCobro } from '@/features/cobro/useCobro';
import { COMPROBANTE_INICIAL } from '@/features/comprobante/comprobante';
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

export default function Inicio() {
  const tableta = useWindowDimensions().width >= ANCHO_TABLETA;
  const { top, left, right } = useSafeAreaInsets();
  /** El dibujo de la sombra no crece solo cuando la portada cambia de tamaño: se rehace con la medida real. */
  const [medida, setMedida] = useState({ width: 0, height: 0 });
  const persona = useSesion((s) => s.sesion?.persona);
  const nombre = useSesion((s) => s.equipo?.negocio ?? '');
  const negocio = useNegocio((s) => s.negocio);
  const enLinea = useSesion((s) => s.enLinea);
  const cambiarPersona = useSesion((s) => s.cambiarPersona);
  const lineas = usePedido((s) => s.lineas);
  const vaciar = usePedido((s) => s.vaciar);
  useConfiguracion();
  const caja = useCaja();
  useCarta(); // Adelanta la descarga para que la carta abra al instante.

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
  const unidades = contarUnidades(lineas);
  const enCurso = formatearSoles(totalProvisional(lineas));
  const portada = negocio?.portada_url;
  const nuevo = () => {
    vaciar();
    // Un pedido abandonado no deja su comprobante ni su cliente al siguiente.
    useCobro.getState().elegir(COMPROBANTE_INICIAL);
    router.push('/carta');
  };
  const confirmarNuevo = () =>
    Alert.alert('¿Empezar un pedido nuevo?', 'Se borrará el pedido que está en curso.', [
      { text: 'Volver', style: 'cancel' },
      { text: 'Empezar de nuevo', style: 'destructive', onPress: nuevo },
    ]);

  return (
    <View style={estilos.fondo}>
      <StatusBar style={enFoco ? 'light' : 'dark'} />
      <ScrollView
        style={estilos.fondo}
        contentContainerStyle={[estilos.cuerpo, tableta && estilos.enFila]}
        alwaysBounceVertical={false}>
        <View style={[estilos.portada, tableta && estilos.portadaTableta, { paddingTop: top + 12, paddingLeft: left + 20 }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => setMedida(e.nativeEvent.layout)}>
            {portada ? <FotoProducto fotoUrl={portada} ilustracion={null} tamano={200} /> : null}
            {/* Sobre la foto, la sombra hace legible el texto; sobre el color de la marca basta un tono. */}
            <Svg key={`${medida.width}x${medida.height}`} width={medida.width} height={medida.height} style={estilos.sombra}>
              <Defs>
                <LinearGradient id="sombra" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={tema.color.tinta} stopOpacity={portada ? 0.7 : 0} />
                  <Stop offset="0.4" stopColor={tema.color.tinta} stopOpacity={portada ? 0.1 : 0} />
                  <Stop offset="1" stopColor={tema.color.tinta} stopOpacity={portada ? 0.9 : 0.35} />
                </LinearGradient>
              </Defs>
              <Rect width={medida.width} height={medida.height} fill="url(#sombra)" />
            </Svg>
          </View>

          <View style={estilos.marca}>
            {negocio?.logo_url ? <Logo url={negocio.logo_url} /> : null}
            <Texto tipo="titular" tamano={26} color={tema.color.sobreMarca} numberOfLines={2} style={estilos.flexible}>
              {negocio?.lema ?? '¿Qué va a pedir?'}
            </Texto>
            {persona ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={persona.nombre}
                accessibilityHint="Cambia de persona"
                onPress={() => void cambiarPersona()}
                style={({ pressed }) => [estilos.persona, pressed && estilos.personaPresionada]}>
                <Icono nombre="persona" tamano={24} color={tema.color.sobreTinta} />
              </Pressable>
            ) : null}
          </View>

          <Texto tipo="titular" tamano={tableta ? 72 : 60} color={tema.color.sobreMarca} style={estilos.nombre}>
            {negocio?.nombre ?? nombre}
          </Texto>
        </View>

        <View style={[estilos.panel, tableta && estilos.panelTableta, { paddingRight: right + 20 }]}>
          {enLinea ? null : <Texto color={tema.color.aviso}>Sin internet: puede armar el pedido, pero no cobrar.</Texto>}

          {hayPedido ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Continuar pedido, ${unidades} en el pedido, ${enCurso}`}
              onPress={() => router.push('/carta')}
              style={({ pressed }) => [estilos.continuar, pressed && estilos.continuarPresionado]}>
              <View style={estilos.flexible}>
                <Texto tipo="fuerte" tamano={22} color={tema.color.sobreMarca} numberOfLines={1} adjustsFontSizeToFit>
                  Continuar pedido
                </Texto>
                <Texto color={tema.color.sobreMarca}>{unidades === 1 ? '1 producto' : `${unidades} productos`}</Texto>
              </View>
              <Texto tipo="titular" tamano={32} color={tema.color.sobreMarca}>
                {enCurso}
              </Texto>
            </Pressable>
          ) : (
            <Boton grande icono="mas" texto="Nuevo pedido" onPress={nuevo} style={estilos.nuevo} />
          )}

          <View style={estilos.fila}>
            {hayPedido ? (
              <Boton variante="secundario" texto="Nuevo pedido" onPress={confirmarNuevo} style={estilos.mitad} />
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Caja: ${valorCaja}`}
              onPress={() => router.push('/caja')}
              style={({ pressed }) => [estilos.mitad, estilos.caja, pressed && estilos.cajaPresionada]}>
              <Icono nombre="caja" tamano={24} />
              <View style={estilos.encoge}>
                <Texto tipo="fuerte" tamano={18} numberOfLines={1}>
                  Caja
                </Texto>
                <Texto tamano={14} color={caja.data && !caja.data.abierta ? tema.color.aviso : tema.color.apagado} numberOfLines={1}>
                  {valorCaja}
                </Texto>
              </View>
            </Pressable>
          </View>

          {esSimulado ? (
            <Texto tamano={14} color={tema.color.apagado}>
              Servidor simulado
            </Texto>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const estilos = crearEstilos(() => ({
  fondo: { flex: 1, backgroundColor: tema.color.fondo },
  cuerpo: { flexGrow: 1 },
  enFila: { flexDirection: 'row' },
  flexible: { flex: 1 },
  encoge: { flexShrink: 1 },
  fila: { flexDirection: 'row', gap: 12 },
  // Llena lo que el panel deja libre; abajo reserva lo que el panel le monta encima.
  portada: { flexGrow: 1, minHeight: 300, gap: 32, paddingRight: 20, paddingBottom: 48, overflow: 'hidden', backgroundColor: tema.color.marca },
  portadaTableta: { flexBasis: 0, flexGrow: 1.2, paddingBottom: 36 },
  sombra: { position: 'absolute', top: 0, left: 0 },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  persona: {
    width: tema.toque,
    height: tema.toque,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tema.radio.medio,
    // Tinta a medias: se lee sobre cualquier foto sin taparla.
    backgroundColor: `${tema.color.tinta}B3`,
  },
  personaPresionada: { backgroundColor: tema.color.tinta },
  nombre: { marginTop: 'auto', maxWidth: '92%' },
  panel: {
    gap: 12,
    marginTop: -24,
    paddingTop: 20,
    paddingLeft: 20,
    paddingBottom: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: tema.color.fondo,
  },
  panelTableta: { flexBasis: 0, flexGrow: 1, marginTop: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, justifyContent: 'flex-end' },
  nuevo: { minHeight: 84, borderRadius: tema.radio.grande },
  continuar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 84,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: tema.radio.grande,
    backgroundColor: tema.color.marca,
  },
  continuarPresionado: { backgroundColor: tema.color.marcaPresionada },
  mitad: { flex: 1, minHeight: 68, paddingHorizontal: 12 },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderRadius: tema.radio.medio,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
  },
  cajaPresionada: { backgroundColor: tema.color.controlSuave },
}));
