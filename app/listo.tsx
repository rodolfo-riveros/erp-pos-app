import { useQuery } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';

import { leerVenta } from '@/api/servicios';
import { EstadoSunat, LineaEstado } from '@/features/impresion/EstadoSunat';
import { compartirComprobante } from '@/features/impresion/compartirComprobante';
import { useImpresion } from '@/features/impresion/useImpresion';
import { formatearSoles } from '@/lib/dinero';
import { crearEstilos, tema } from '@/tema/tema';
import { Boton } from '@/ui/Boton';
import { Pantalla } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';
import { useTostadaSi } from '@/ui/tostadas';

const SEGUNDOS = 15;
const volver = () => router.dismissTo('/');

export default function Listo() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const reciente = useImpresion((s) => s.recientes.find((r) => r.venta.id === id));
  const ajustes = useImpresion((s) => s.ajustes);
  const estado = useImpresion((s) => s.estado);
  const imprimir = useImpresion((s) => s.imprimir);
  const actualizarVenta = useImpresion((s) => s.actualizarVenta);
  const [error, setError] = useState<string | null>(null);
  const [quedan, setQuedan] = useState(SEGUNDOS);
  const [compartiendo, setCompartiendo] = useState(false);
  const automatico = useRef(false);

  const mandar = useCallback(async () => {
    setError(null);
    setQuedan(SEGUNDOS);
    try {
      await imprimir(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo imprimir.');
    }
  }, [id, imprimir]);

  // El comprobante sale solo, una única vez, al confirmarse el pago.
  useEffect(() => {
    if (automatico.current || !ajustes || !reciente || reciente.impreso) return;
    automatico.current = true;
    void mandar();
  }, [ajustes, reciente, mandar]);

  const venta = useQuery({
    queryKey: ['venta', id],
    queryFn: () => leerVenta(id),
    refetchInterval: (q) => (q.state.data && q.state.data.comprobante.estado !== 'pendiente' ? false : 3_000),
  }).data;
  useEffect(() => {
    if (venta) actualizarVenta(venta);
  }, [venta, actualizarVenta]);

  // Con un problema de impresión, o mientras se elige a quién enviar, se queda en la pantalla.
  const pausado = error !== null || !ajustes || estado === 'imprimiendo' || compartiendo;
  useEffect(() => {
    if (pausado) return;
    if (quedan <= 0) {
      volver();
      return;
    }
    const reloj = setTimeout(() => setQuedan((q) => q - 1), 1_000);
    return () => clearTimeout(reloj);
  }, [quedan, pausado]);

  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => {
      volver();
      return true;
    });
    return () => s.remove();
  }, []);

  useTostadaSi(
    'imprimir',
    error
      ? { tipo: 'error', icono: 'impresora', titulo: 'No se pudo imprimir', detalle: `${error} La venta quedó registrada.` }
      : !ajustes
        ? { tipo: 'aviso', icono: 'impresora', titulo: 'No hay impresora configurada', detalle: 'La venta quedó registrada. Puede imprimir después.' }
        : null,
  );

  if (!reciente) return <Redirect href="/" />;
  const { documento, venta: actual } = reciente;

  const compartir = async () => {
    setCompartiendo(true);
    setQuedan(SEGUNDOS);
    await compartirComprobante(documento, actual.estado === 'anulada');
    setCompartiendo(false);
  };

  return (
    <Pantalla angosta>
      <ScrollView contentContainerStyle={estilos.cuerpo}>
        <View style={estilos.numero} accessible accessibilityLabel={`Pago confirmado. Pedido número ${documento.numero_pedido}`}>
          <Texto tipo="fuerte" tamano={22} color={tema.color.sobreMarca}>
            Pago confirmado
          </Texto>
          <Texto tipo="media" tamano={18} color={tema.color.sobreMarca} style={estilos.pedido}>
            Pedido
          </Texto>
          <Texto tipo="titular" tamano={150} color={tema.color.sobreMarca} maxFontSizeMultiplier={1}>
            {documento.numero_pedido}
          </Texto>
          <Texto tipo="media" tamano={18} color={tema.color.sobreMarca} style={estilos.centro}>
            {[documento.nombre_cliente, documento.tipo_atencion === 'llevar' ? 'Para llevar' : 'Para comer aquí']
              .filter(Boolean)
              .join(', ')}
          </Texto>
        </View>

        {documento.vuelto_centimos > 0 ? (
          <View style={estilos.vuelto}>
            <Texto tipo="fuerte" tamano={22}>
              Vuelto
            </Texto>
            <Texto tipo="titular" tamano={52}>
              {formatearSoles(documento.vuelto_centimos)}
            </Texto>
          </View>
        ) : null}

        <View style={estilos.estados}>
          <Texto tipo="fuerte">
            {documento.comprobante.titulo} {documento.comprobante.serie_numero}
          </Texto>
          {ajustes ? (
            <LineaEstado
              icono="impresora"
              texto={estado === 'imprimiendo' ? 'Imprimiendo' : error ? 'Sin imprimir' : ajustes.conexion === 'pantalla' ? 'Impresión de prueba, solo en pantalla' : reciente.impreso ? 'Impreso' : 'Por imprimir'}
            />
          ) : null}
          <EstadoSunat estado={reciente.venta.comprobante.estado} />
        </View>

        <Boton grande icono="mas" texto="Nuevo pedido" onPress={() => { volver(); router.push('/carta'); }} />
        <View style={estilos.fila}>
          <Boton
            variante="secundario"
            icono="impresora"
            texto={!ajustes ? 'Impresora' : error ? 'Volver a intentar' : reciente.impreso ? 'Reimprimir' : 'Imprimir'}
            onPress={() => (ajustes ? void mandar() : router.push('/impresora'))}
            cargando={estado === 'imprimiendo'}
            style={estilos.mitad}
          />
          <Boton
            variante="secundario"
            icono="chat"
            texto="WhatsApp"
            onPress={() => void compartir()}
            cargando={compartiendo}
            style={estilos.mitad}
          />
        </View>
        <Boton variante="texto" texto="Ver comprobante" onPress={() => router.push({ pathname: '/venta', params: { id } })} />
        <Texto tamano={15} color={tema.color.apagado} style={estilos.centro}>
          {pausado ? ' ' : `Vuelve al inicio en ${quedan} s`}
        </Texto>
      </ScrollView>
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
  cuerpo: { padding: 16, gap: 14 },
  centro: { textAlign: 'center' },
  numero: { alignItems: 'center', padding: 20, borderRadius: tema.radio.grande, backgroundColor: tema.color.marca },
  pedido: { marginTop: 8 },
  vuelto: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  estados: { gap: 8, padding: 16, borderRadius: tema.radio.medio, backgroundColor: tema.color.superficie, borderWidth: 1, borderColor: tema.color.borde },
  fila: { flexDirection: 'row', gap: 10 },
  mitad: { flex: 1, paddingHorizontal: 10 },
}));
