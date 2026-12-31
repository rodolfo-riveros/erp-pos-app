import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Linking, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { esSimulado } from '@/api/cliente';
import { useConfiguracion } from '@/api/consultas';
import { useImpresion } from '@/features/impresion/useImpresion';
import { useSesion } from '@/features/sesion/useSesion';
import { ANCHO_TABLETA, crearEstilos, tema } from '@/tema/tema';
import { Boton } from '@/ui/Boton';
import { Icono, type NombreIcono } from '@/ui/Icono';
import { Texto } from '@/ui/Texto';
import { tostada } from '@/ui/tostadas';

const ROL = { cajero: 'Cajero', tomador: 'Tomador de pedido', administrador: 'Administrador' } as const;
const CONEXION = { pantalla: 'En pantalla, solo para probar', red: 'Red local', bluetooth: 'Bluetooth' } as const;
const ESTADO = { sin_probar: 'Revisando', lista: 'Lista', sin_conexion: 'Sin conexión', imprimiendo: 'Imprimiendo' } as const;

function Seccion({ icono, titulo, children }: { icono: NombreIcono; titulo: string; children: ReactNode }) {
  return (
    <View style={estilos.seccion}>
      <View style={estilos.encabezado}>
        <Icono nombre={icono} tamano={24} color={tema.color.marca} />
        <Texto tipo="fuerte" tamano={20} accessibilityRole="header">
          {titulo}
        </Texto>
      </View>
      {children}
    </View>
  );
}

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <View style={estilos.dato} accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <Texto color={tema.color.apagado}>{nombre}</Texto>
      <Texto tipo="fuerte" style={estilos.valor}>
        {valor}
      </Texto>
    </View>
  );
}

export default function Configuracion() {
  const tableta = useWindowDimensions().width >= ANCHO_TABLETA;
  const persona = useSesion((s) => s.sesion?.persona);
  const equipo = useSesion((s) => s.equipo);
  const enLinea = useSesion((s) => s.enLinea);
  const cambiarPersona = useSesion((s) => s.cambiarPersona);
  const ajustes = useImpresion((s) => s.ajustes);
  const estado = useImpresion((s) => s.estado);
  const revisar = useImpresion((s) => s.revisar);
  const { refetch } = useConfiguracion();
  const [probando, setProbando] = useState(false);

  useFocusEffect(useCallback(() => void revisar(), [revisar]));

  const probarConexion = async () => {
    setProbando(true);
    try {
      const { isSuccess } = await refetch();
      tostada({
        id: 'red',
        tipo: isSuccess ? 'exito' : 'error',
        icono: isSuccess ? 'internet' : 'sinInternet',
        titulo: isSuccess ? 'Conexión correcta' : 'Sin conexión con el servidor',
        detalle: isSuccess ? 'El servidor respondió.' : 'Revise el Wi-Fi y vuelva a probar.',
      });
    } finally {
      setProbando(false);
    }
  };
  const abrirWifi = () =>
    Linking.sendIntent('android.settings.WIFI_SETTINGS').catch(() => {
      tostada({ tipo: 'error', titulo: 'No se pudo abrir el Wi-Fi', detalle: 'Ábralo desde los ajustes del equipo.' });
    });

  return (
    <SafeAreaView style={estilos.fondo} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={estilos.cuerpo}>
        <Texto tipo="titular" tamano={38} accessibilityRole="header">
          Configuración
        </Texto>
        <View style={[estilos.columnas, tableta && estilos.enFila]}>
          <View style={[estilos.columna, tableta && estilos.flexible]}>
            <Seccion icono="impresora" titulo="Impresora">
              <Dato nombre="Conexión" valor={ajustes ? CONEXION[ajustes.conexion] : 'Sin configurar'} />
              {ajustes && ajustes.conexion !== 'pantalla' ? (
                <>
                  <Dato nombre="Ticketera" valor={ajustes.nombre} />
                  <Dato nombre="Estado" valor={ESTADO[estado]} />
                </>
              ) : null}
              {ajustes ? <Dato nombre="Papel" valor={`${ajustes.papel} mm`} /> : null}
              <Boton
                variante="secundario"
                texto={ajustes ? 'Cambiar impresora' : 'Configurar impresora'}
                onPress={() => router.push('/impresora')}
              />
            </Seccion>
          </View>

          <View style={[estilos.columna, tableta && estilos.flexible]}>
            <Seccion icono={enLinea ? 'internet' : 'sinInternet'} titulo="Wi-Fi e internet">
              <Dato nombre="Estado" valor={enLinea ? 'En línea' : 'Sin conexión'} />
              <Dato nombre="Servidor" valor={esSimulado ? 'Simulado, solo para probar' : (equipo?.base ?? '')} />
              <Boton variante="secundario" texto="Elegir red Wi-Fi" onPress={() => void abrirWifi()} />
              <Boton variante="secundario" texto="Probar conexión" onPress={() => void probarConexion()} cargando={probando} />
            </Seccion>
            <Seccion icono="persona" titulo="Usuario">
              <Dato nombre="Negocio" valor={equipo?.negocio ?? ''} />
              {persona ? <Dato nombre={ROL[persona.rol]} valor={persona.nombre} /> : null}
              <Boton variante="secundario" texto="Cambiar de usuario" onPress={() => void cambiarPersona()} />
            </Seccion>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = crearEstilos(() => ({
  fondo: { flex: 1, backgroundColor: tema.color.fondo },
  flexible: { flex: 1 },
  cuerpo: { padding: 20, paddingTop: 12, gap: 14 },
  columnas: { gap: 14 },
  enFila: { flexDirection: 'row', alignItems: 'flex-start' },
  columna: { gap: 14 },
  seccion: {
    gap: 12,
    padding: 16,
    borderRadius: tema.radio.grande,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
  },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dato: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  valor: { flexShrink: 1, textAlign: 'right' },
}));
