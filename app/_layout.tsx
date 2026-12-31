import { SofiaSans_400Regular } from '@expo-google-fonts/sofia-sans/400Regular';
import { SofiaSans_600SemiBold } from '@expo-google-fonts/sofia-sans/600SemiBold';
import { SofiaSans_700Bold } from '@expo-google-fonts/sofia-sans/700Bold';
import { SofiaSansCondensed_800ExtraBold } from '@expo-google-fonts/sofia-sans-condensed/800ExtraBold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useCobro } from '@/features/cobro/useCobro';
import { useSesion } from '@/features/sesion/useSesion';
import { clienteConsultas } from '@/lib/consultas';
import { tema, useVersionTema } from '@/tema/tema';
import { ZonaTostadas } from '@/ui/ZonaTostadas';

void SplashScreen.preventAutoHideAsync();

export default function Raiz() {
  const [conLetras, falloLetras] = useFonts({
    SofiaSans_400Regular,
    SofiaSans_600SemiBold,
    SofiaSans_700Bold,
    SofiaSansCondensed_800ExtraBold,
  });
  const lista = useSesion((s) => s.lista);
  const restaurar = useSesion((s) => s.restaurar);
  const vinculado = useSesion((s) => s.equipo !== null);
  const conPersona = useSesion((s) => s.sesion !== null);
  const cobroLeido = useCobro((s) => s.leido);
  const version = useVersionTema((s) => s.version);
  const preparada = lista && cobroLeido && (conLetras || falloLetras !== null);

  useEffect(() => void restaurar(), [restaurar]);
  useEffect(() => {
    if (preparada) void SplashScreen.hideAsync();
  }, [preparada]);

  if (!preparada) return null;
  return (
    <QueryClientProvider client={clienteConsultas}>
      <StatusBar style="dark" />
      <ZonaTostadas key={`tostadas-${version}`} />
      {/* Mide de nuevo el borde superior: con una tostada arriba, la pantalla ya no necesita dejar ese espacio. */}
      <SafeAreaProvider key={version}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tema.color.fondo } }}>
          <Stack.Protected guard={vinculado && conPersona}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="carta" />
            <Stack.Screen name="opciones" />
            <Stack.Screen name="pedido" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="nota" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="preguntas" />
            <Stack.Screen name="resumen" />
            <Stack.Screen name="voz" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="comprobante" />
            <Stack.Screen name="cobro" />
            <Stack.Screen name="cobrando" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="listo" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="venta" />
            <Stack.Screen name="caja" />
            <Stack.Screen name="impresora" />
          </Stack.Protected>
          <Stack.Protected guard={vinculado && !conPersona}>
            <Stack.Screen name="pin" options={{ animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={!vinculado}>
            <Stack.Screen name="vincular" options={{ animation: 'fade' }} />
          </Stack.Protected>
        </Stack>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
