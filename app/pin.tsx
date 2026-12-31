import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { ErrorApi, mensajeDeError } from '@/api/errores';
import { useSesion } from '@/features/sesion/useSesion';
import { tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Pantalla } from '@/ui/Pantalla';
import { TecladoNumerico } from '@/ui/TecladoNumerico';
import { Texto } from '@/ui/Texto';

const MINIMO = 4;
const MAXIMO = 6;

export default function Pin() {
  const negocio = useSesion((s) => s.equipo?.negocio ?? '');
  const ingresar = useSesion((s) => s.ingresar);
  const desvincular = useSesion((s) => s.desvincular);
  const [pin, setPin] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bloqueado, setBloqueado] = useState(false);

  const enviar = async (valor: string) => {
    if (enviando || valor.length < MINIMO) return;
    setEnviando(true);
    setError(null);
    try {
      await ingresar(valor);
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'pin_bloqueado') setBloqueado(true);
      const quedan = e instanceof ErrorApi ? e.intentosRestantes : undefined;
      const intentos = quedan === undefined ? '' : quedan === 1 ? ' Queda 1 intento.' : ` Quedan ${quedan} intentos.`;
      setError(mensajeDeError(e) + intentos);
      setPin('');
      setEnviando(false);
    }
  };

  const digito = (d: string) => {
    if (pin.length >= MAXIMO) return;
    const nuevo = pin + d;
    setPin(nuevo);
    setError(null);
    if (nuevo.length === MAXIMO) void enviar(nuevo);
  };

  const confirmarDesvincular = () =>
    Alert.alert('¿Desvincular este equipo?', 'Se borra el pedido en curso. Necesitará usuario y contraseña para volver.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desvincular', style: 'destructive', onPress: () => void desvincular() },
    ]);

  return (
    <Pantalla angosta>
      <ScrollView contentContainerStyle={estilos.cuerpo}>
        <View style={estilos.titulo}>
          <Texto tipo="media" tamano={18} color={tema.color.apagado}>
            {negocio}
          </Texto>
          <Texto tipo="titular" tamano={44} accessibilityRole="header">
            Ingrese su PIN
          </Texto>
        </View>
        {bloqueado ? (
          <Aviso
            titulo="PIN bloqueado"
            lineas={['Hubo 5 intentos fallidos. Un administrador debe vincular el equipo otra vez.']}
          />
        ) : (
          <>
            <View style={estilos.puntos} accessible accessibilityLabel={`${pin.length} dígitos escritos`}>
              {Array.from({ length: MAXIMO }, (_, i) => (
                <View key={i} style={[estilos.punto, i >= MINIMO && estilos.opcional, i < pin.length && estilos.lleno]} />
              ))}
            </View>
            <Texto tipo="media" tamano={17} color={tema.color.marca} style={estilos.error} accessibilityLiveRegion="polite">
              {error ?? ' '}
            </Texto>
            <TecladoNumerico onDigito={digito} onBorrar={() => setPin(pin.slice(0, -1))} deshabilitado={enviando} />
            <Boton
              grande
              texto="Entrar"
              onPress={() => void enviar(pin)}
              deshabilitado={pin.length < MINIMO}
              cargando={enviando}
            />
          </>
        )}
        <Boton variante="texto" texto="Desvincular equipo" onPress={confirmarDesvincular} />
      </ScrollView>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 14, width: '100%', maxWidth: 460, alignSelf: 'center' },
  titulo: { alignItems: 'center', gap: 4 },
  puntos: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 10 },
  punto: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: tema.color.tinta },
  opcional: { borderColor: tema.color.sobreTintaSuave },
  lleno: { backgroundColor: tema.color.marca, borderColor: tema.color.marca },
  error: { textAlign: 'center' },
});
