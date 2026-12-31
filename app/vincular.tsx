import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { esSimulado } from '@/api/cliente';
import { baseDesdeDireccion } from '@/api/direccion';
import { mensajeDeError } from '@/api/errores';
import { useSesion } from '@/features/sesion/useSesion';
import { tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { Pantalla } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';

export default function Vincular() {
  const vincular = useSesion((s) => s.vincular);
  const [direccion, setDireccion] = useState('');
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorDireccion, setErrorDireccion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const enviar = async () => {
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
      await vincular(base, usuario.trim(), clave);
    } catch (e) {
      setError(mensajeDeError(e));
      setEnviando(false);
    }
  };

  return (
    <Pantalla angosta>
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        <View style={estilos.titulo}>
          <Texto tipo="titular" tamano={44} accessibilityRole="header">
            Vincule este equipo
          </Texto>
          <Texto tamano={18} color={tema.color.apagado}>
            Solo se hace una vez. Después, cada persona entra con su PIN.
          </Texto>
        </View>
        {esSimulado ? (
          <Aviso titulo="Servidor simulado" lineas={['Los datos de acceso de prueba están en CLAUDE.md.']} />
        ) : null}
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
        <Campo
          etiqueta="Usuario"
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
          onSubmitEditing={enviar}
        />
        <Boton grande texto="Vincular" onPress={enviar} cargando={enviando} />
      </ScrollView>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 18 },
  titulo: { gap: 6, marginBottom: 6 },
});
