import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { esSimulado } from '@/api/cliente';
import { baseDesdeDireccion } from '@/api/direccion';
import { ErrorApi, mensajeDeError } from '@/api/errores';
import { EscanerServidor } from '@/features/sesion/EscanerServidor';
import { useSesion } from '@/features/sesion/useSesion';
import { tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { Pantalla } from '@/ui/Pantalla';
import { Seleccion } from '@/ui/Seleccion';
import { Texto } from '@/ui/Texto';

export default function Vincular() {
  const vincular = useSesion((s) => s.vincular);
  /** Sin elegir todavía, leída del QR o escrita a mano. */
  const [origen, setOrigen] = useState<'qr' | 'mano' | null>(null);
  const [escaneando, setEscaneando] = useState(false);
  const [direccion, setDireccion] = useState('');
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorDireccion, setErrorDireccion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** El servidor los manda solo si el negocio tiene varios. */
  const [locales, setLocales] = useState<{ id: string; nombre: string }[]>([]);

  const enviar = async (localId?: string) => {
    if (enviando) return;
    setError(null);
    const base = baseDesdeDireccion(direccion);
    setErrorDireccion(base ? null : 'Escriba la dirección completa, por ejemplo: minegocio.dominio.pe');
    if (!base) return;
    if (!usuario.trim() || !clave) {
      setError('Escriba su usuario y contraseña.');
      return;
    }
    setEnviando(true);
    try {
      await vincular(base, usuario.trim(), clave, localId);
    } catch (e) {
      if (e instanceof ErrorApi && e.locales) setLocales(e.locales);
      else setError(mensajeDeError(e));
      setEnviando(false);
    }
  };

  const cambiarServidor = () => {
    setOrigen(null);
    setDireccion('');
    setErrorDireccion(null);
    setError(null);
    setLocales([]);
  };

  return (
    <Pantalla angosta>
      {escaneando ? (
        <EscanerServidor
          onCerrar={() => setEscaneando(false)}
          onLeer={(leida) => {
            setDireccion(leida);
            setOrigen('qr');
            setEscaneando(false);
          }}
        />
      ) : null}
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        <View style={estilos.producto}>
          <Image source={require('../assets/icon.png')} style={estilos.logo} accessible={false} />
          <Texto tipo="fuerte" tamano={22}>
            {Constants.expoConfig?.name}
          </Texto>
        </View>
        <View style={estilos.titulo}>
          <Texto tipo="titular" tamano={44} accessibilityRole="header">
            Vincule este equipo
          </Texto>
          <Texto tamano={18} color={tema.color.apagado}>
            {origen ? 'Solo se hace una vez. Después, cada persona entra con su PIN.' : 'Escanee el QR que sale en el sistema, en Equipos.'}
          </Texto>
        </View>
        {esSimulado ? (
          <Aviso titulo="Servidor simulado" lineas={['Los datos de acceso de prueba están en CLAUDE.md.']} />
        ) : null}
        {origen === null ? (
          <>
            <Boton grande texto="Escanear QR" onPress={() => setEscaneando(true)} />
            <Boton variante="texto" texto="Escribir la dirección" onPress={() => setOrigen('mano')} />
          </>
        ) : (
          <>
            {origen === 'qr' ? (
              <View style={estilos.servidor}>
                <Texto color={tema.color.apagado}>Servidor</Texto>
                <Texto tipo="fuerte" tamano={18}>
                  {direccion.replace(/^https?:\/\//, '')}
                </Texto>
              </View>
            ) : (
              <Campo
                etiqueta="Dirección del negocio"
                placeholder="minegocio.dominio.pe"
                value={direccion}
                onChangeText={setDireccion}
                error={errorDireccion}
                autoCapitalize="none"
                autoCorrect={false}
                inputMode="url"
              />
            )}
            <Campo
              etiqueta="Usuario o correo"
              inputMode="email"
              value={usuario}
              onChangeText={setUsuario}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
            />
            <Campo
              etiqueta="Contraseña"
              value={clave}
              onChangeText={setClave}
              error={error}
              secureTextEntry
              autoComplete="current-password"
              onSubmitEditing={() => void enviar()}
            />
            {locales.length > 0 ? (
              <View style={estilos.locales}>
                <Texto tipo="media">¿En qué local está este equipo?</Texto>
                <Seleccion
                  opciones={locales.map((l) => ({ valor: l.id, texto: l.nombre }))}
                  valor={null}
                  onElegir={(id) => void enviar(id)}
                />
              </View>
            ) : (
              <Boton grande texto="Vincular" onPress={() => void enviar()} cargando={enviando} />
            )}
            <Boton variante="texto" texto="Cambiar servidor" onPress={cambiarServidor} deshabilitado={enviando} />
          </>
        )}
      </ScrollView>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 18 },
  producto: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 56, height: 56, borderRadius: tema.radio.medio },
  titulo: { gap: 6, marginBottom: 6 },
  servidor: { gap: 2 },
  locales: { gap: 12 },
});
