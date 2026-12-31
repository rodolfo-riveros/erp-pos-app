import { router } from 'expo-router';
import { useState } from 'react';
import { PermissionsAndroid, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { VistaTicket } from '@/features/impresion/VistaTicket';
import { driver } from '@/features/impresion/driver';
import { crearImpresora, direccionBluetooth, direccionRed, type AjustesImpresora } from '@/features/impresion/impresora';
import { ticketDePrueba, type AnchoPapel } from '@/features/impresion/ticket';
import { useImpresion } from '@/features/impresion/useImpresion';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { Pantalla } from '@/ui/Pantalla';
import { Seleccion } from '@/ui/Seleccion';
import { Texto } from '@/ui/Texto';
import { tostada } from '@/ui/tostadas';

/** Desde Android 12 buscar y conectar piden permiso; antes, buscar pedía ubicación. */
async function permisoBluetooth(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const { BLUETOOTH_SCAN, BLUETOOTH_CONNECT, ACCESS_FINE_LOCATION } = PermissionsAndroid.PERMISSIONS;
  const pedidos = Number(Platform.Version) >= 31 ? [BLUETOOTH_SCAN, BLUETOOTH_CONNECT] : [ACCESS_FINE_LOCATION];
  const r = await PermissionsAndroid.requestMultiple(pedidos);
  return pedidos.every((p) => r[p] === PermissionsAndroid.RESULTS.GRANTED);
}

type Equipo = { nombre: string; direccion: string };

export default function ImpresoraPantalla() {
  const guardados = useImpresion((s) => s.ajustes);
  const configurar = useImpresion((s) => s.configurar);
  const [conexion, setConexion] = useState<AjustesImpresora['conexion']>(guardados?.conexion ?? (driver ? 'red' : 'pantalla'));
  const [ip, setIp] = useState(guardados?.conexion === 'red' ? guardados.direccion : '');
  const [equipo, setEquipo] = useState<Equipo | null>(
    guardados?.conexion === 'bluetooth' ? { nombre: guardados.nombre, direccion: guardados.direccion } : null,
  );
  const [papel, setPapel] = useState<AnchoPapel>(guardados?.papel ?? 80);
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [ocupado, setOcupado] = useState<'buscar' | 'probar' | null>(null);
  const [vista, setVista] = useState(false);

  const ajustes: AjustesImpresora | null =
    conexion === 'pantalla'
      ? { conexion, direccion: '', nombre: 'En pantalla', papel }
      : conexion === 'red'
        ? direccionRed(ip)
          ? { conexion, direccion: ip.trim(), nombre: ip.trim(), papel }
          : null
        : equipo
          ? { conexion, direccion: equipo.direccion, nombre: equipo.nombre, papel }
          : null;

  const buscar = async () => {
    if (!driver) return;
    setOcupado('buscar');
    try {
      if (!(await permisoBluetooth())) {
        tostada({ id: 'imprimir', tipo: 'error', titulo: 'Falta el permiso de dispositivos cercanos', detalle: 'Actívelo en los ajustes del equipo.' });
        return;
      }
      const { paired, found } = await driver.scan();
      const unicos = new Map([...paired, ...found].map((d) => [d.address, { nombre: d.name || d.address, direccion: direccionBluetooth(d) }]));
      setEquipos([...unicos.values()]);
    } catch {
      tostada({ id: 'imprimir', tipo: 'error', titulo: 'No se pudo buscar', detalle: 'Encienda el Bluetooth y acepte el permiso.' });
    } finally {
      setOcupado(null);
    }
  };

  const probar = async () => {
    if (!ajustes) return;
    setOcupado('probar');
    try {
      await crearImpresora(ajustes).imprimir(ticketDePrueba(papel));
      setVista(ajustes.conexion === 'pantalla');
      tostada(
        ajustes.conexion === 'pantalla'
          ? { id: 'imprimir', tipo: 'exito', icono: 'impresora', titulo: 'Así saldrá el ticket' }
          : { id: 'imprimir', tipo: 'exito', icono: 'impresora', titulo: 'Prueba enviada', detalle: 'Revise tildes, la ñ y el borde derecho.' },
      );
    } catch {
      tostada({ id: 'imprimir', tipo: 'error', icono: 'impresora', titulo: 'La ticketera no respondió', detalle: 'Revise que esté encendida y en la misma red.' });
    } finally {
      setOcupado(null);
    }
  };

  const cambiar = (accion: () => void) => {
    accion();
    setVista(false);
  };

  return (
    <Pantalla angosta titulo="Impresora" onAtras={() => router.back()}>
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        <Seleccion
          opciones={[
            ...(driver
              ? [
                  { valor: 'red' as const, texto: 'Red local', detalle: 'Ticketera con cable o Wi-Fi' },
                  { valor: 'bluetooth' as const, texto: 'Bluetooth', detalle: 'Ticketera portátil' },
                ]
              : []),
            { valor: 'pantalla' as const, texto: 'En pantalla', detalle: 'Para probar sin ticketera' },
          ]}
          valor={conexion}
          onElegir={(v) => cambiar(() => setConexion(v))}
        />
        {conexion === 'red' ? (
          <Campo
            etiqueta="Dirección IP"
            placeholder="192.168.1.50"
            value={ip}
            onChangeText={(t) => cambiar(() => setIp(t))}
            autoCorrect={false}
            keyboardType="numbers-and-punctuation"
            error={ip && !direccionRed(ip) ? 'Escriba la IP completa, por ejemplo 192.168.1.50' : null}
          />
        ) : null}
        {conexion === 'bluetooth' ? (
          <View style={estilos.grupo}>
            <Boton variante="secundario" icono="buscar" texto="Buscar ticketeras" onPress={() => void buscar()} cargando={ocupado === 'buscar'} />
            {equipos?.length === 0 ? <Texto>No se encontró ninguna. Acérquela y vuelva a buscar.</Texto> : null}
            <Seleccion
              opciones={(equipos ?? (equipo ? [equipo] : [])).map((e) => ({ valor: e.direccion, texto: e.nombre }))}
              valor={equipo?.direccion ?? null}
              onElegir={(d) => cambiar(() => setEquipo(equipos?.find((e) => e.direccion === d) ?? equipo))}
            />
          </View>
        ) : null}
        <View style={estilos.grupo}>
          <Texto tipo="media">Ancho del papel</Texto>
          <Seleccion
            fila
            opciones={[
              { valor: '58', texto: '58 mm' },
              { valor: '80', texto: '80 mm' },
            ]}
            valor={String(papel)}
            onElegir={(v) => cambiar(() => setPapel(v === '58' ? 58 : 80))}
          />
        </View>
        {vista ? <VistaTicket ticket={ticketDePrueba(papel)} papel={papel} /> : null}
        <Boton variante="secundario" texto="Imprimir prueba" onPress={() => void probar()} deshabilitado={!ajustes} cargando={ocupado === 'probar'} />
        <Boton
          grande
          texto="Guardar"
          onPress={() => {
            configurar(ajustes);
            router.back();
          }}
          deshabilitado={!ajustes}
        />
      </ScrollView>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({ cuerpo: { padding: 16, gap: 16 }, grupo: { gap: 10 } });
