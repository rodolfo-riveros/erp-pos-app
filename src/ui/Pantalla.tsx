import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ANCHO_LECTURA, crearEstilos, tema } from '@/tema/tema';

import { BotonIcono } from './BotonIcono';
import { Texto } from './Texto';

type Props = {
  children: ReactNode;
  titulo?: string;
  contexto?: string;
  onAtras?: () => void;
  /** Limita el ancho en tableta para preguntas y formularios. */
  angosta?: boolean;
};

export function Pantalla({ children, titulo, contexto, onAtras, angosta }: Props) {
  return (
    <SafeAreaView style={estilos.fondo}>
      <KeyboardAvoidingView behavior="padding" style={[estilos.cuerpo, angosta && estilos.angosta]}>
        {onAtras || titulo || contexto ? (
          <View style={estilos.cabecera}>
            {onAtras ? <BotonIcono icono="atras" etiqueta="Volver" onPress={onAtras} /> : <View style={estilos.margen} />}
            {titulo ? (
              <Texto tipo="titular" tamano={32} accessibilityRole="header" style={estilos.titulo} numberOfLines={1}>
                {titulo}
              </Texto>
            ) : (
              <View style={estilos.titulo} />
            )}
            {contexto ? (
              <Texto tipo="media" color={tema.color.apagado} numberOfLines={1} style={estilos.contexto}>
                {contexto}
              </Texto>
            ) : null}
          </View>
        ) : null}
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Cargando({ texto }: { texto: string }) {
  return (
    <View style={estilos.centro}>
      <ActivityIndicator size="large" color={tema.color.marca} />
      <Texto color={tema.color.apagado}>{texto}</Texto>
    </View>
  );
}

const estilos = crearEstilos(() => ({
  fondo: { flex: 1, backgroundColor: tema.color.fondo },
  cuerpo: { flex: 1, width: '100%' },
  angosta: { maxWidth: ANCHO_LECTURA, alignSelf: 'center' },
  cabecera: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingRight: 16, paddingLeft: 4 },
  margen: { width: 12 },
  titulo: { flex: 1 },
  contexto: { flexShrink: 1, maxWidth: '65%' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
}));
