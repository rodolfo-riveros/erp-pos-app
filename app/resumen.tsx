import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';

import { useCotizacion } from '@/api/consultas';
import type { TipoAtencion, TipoComprobante } from '@/api/esquemas';
import { ErrorApi, ErrorRed, mensajeDeError } from '@/api/errores';
import { ListaPedido } from '@/features/carrito/ListaPedido';
import { aItems, compararCotizacion, totalProvisional } from '@/features/carrito/carrito';
import { atencionDe, usePedido } from '@/features/carrito/usePedido';
import { useCobro } from '@/features/cobro/useCobro';
import { ElegirComprobante } from '@/features/comprobante/ElegirComprobante';
import { errorComprobante } from '@/features/comprobante/comprobante';
import { useNegocio } from '@/features/negocio/useNegocio';
import { useSesion } from '@/features/sesion/useSesion';
import { formatearSoles, formatearTasa } from '@/lib/dinero';
import { ANCHO_TABLETA, crearEstilos, tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Pantalla } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';
import { useTostadaSi } from '@/ui/tostadas';

export default function Resumen() {
  const tableta = useWindowDimensions().width >= ANCHO_TABLETA;
  const consultas = useQueryClient();
  const puedeCobrar = useSesion((s) => s.sesion?.persona.puede_cobrar ?? false);
  const cambiarPersona = useSesion((s) => s.cambiarPersona);
  const opciones = useNegocio((s) => s.opciones);
  const pedido = usePedido();
  const { lineas } = pedido;
  const atencion = atencionDe(pedido, opciones);
  const comprobante = useCobro((s) => s.comprobante);
  /** Comprobante con que se intentó cobrar y le faltaban datos; al elegir otro, el error ya no corresponde. */
  const [incompleto, setIncompleto] = useState<TipoComprobante | null>(null);
  const arriba = useRef<ScrollViewInstance>(null);
  const items = useMemo(() => aItems(lineas), [lineas]);
  const cotizacion = useCotizacion(items, atencion);
  const [totalAceptado, setTotalAceptado] = useState<number | null>(null);

  const provisional = totalProvisional(lineas);
  const datos = cotizacion.data;
  const dif = datos ? compararCotizacion(lineas, datos) : null;
  const cambioLineas = dif !== null && (dif.agotados.length > 0 || dif.cambios.length > 0);
  // Una promoción del ERP puede cambiar el total sin cambiar ningún precio.
  const cambioTotal =
    !!datos && !cambioLineas && datos.total_centimos !== provisional && datos.total_centimos !== totalAceptado;
  const confirmado = !!datos && !cotizacion.isError && !cambioLineas && !cambioTotal;
  const total = formatearSoles(confirmado ? datos.total_centimos : provisional);

  // La carta muestra el precio para comer aquí. Si lo que cambió es la atención, el precio nuevo se toma
  // solo; cualquier otro cambio de precio se sigue avisando.
  const atencionConPrecio = useRef<TipoAtencion>('aqui');
  const { aceptarDiferencias } = pedido;
  useLayoutEffect(() => {
    if (!datos || atencionConPrecio.current === atencion) return;
    atencionConPrecio.current = atencion;
    const { cambios } = compararCotizacion(lineas, datos);
    if (cambios.length > 0) aceptarDiferencias({ agotados: [], cambios });
  }, [datos, atencion, lineas, aceptarDiferencias]);

  const falla = cotizacion.error;
  useTostadaSi(
    'cotizacion',
    // Sin conexión avisa la app entera.
    falla && !(falla instanceof ErrorRed) ? { tipo: 'error', titulo: 'No se pudo confirmar el total', detalle: mensajeDeError(falla) } : null,
  );
  const faltaOpcion = falla instanceof ErrorApi && falla.codigo === 'falta_opcion';

  const aceptar = () => {
    if (!datos || !dif) return;
    if (cambioLineas) {
      pedido.aceptarDiferencias(dif);
      void consultas.invalidateQueries({ queryKey: ['carta'] });
    } else {
      setTotalAceptado(datos.total_centimos);
    }
  };

  const cobrar = () => {
    const falta = errorComprobante(comprobante) !== null;
    setIncompleto(falta ? comprobante.tipo : null);
    // El error sale junto al campo, que puede haber quedado fuera de la vista.
    if (falta) arriba.current?.scrollTo({ y: 0 });
    else router.push('/cobro');
  };

  // Quien solo toma pedidos deja el equipo en caja: el pedido se conserva al cambiar de persona.
  const pasarACaja = () =>
    Alert.alert('Pasar a caja', 'El pedido queda guardado en este equipo. El cajero ingresa con su PIN y lo cobra.', [
      { text: 'Volver', style: 'cancel' },
      { text: 'Pasar a caja', onPress: () => void cambiarPersona() },
    ]);

  if (lineas.length === 0) {
    return (
      <Pantalla angosta titulo="Su pedido" onAtras={() => router.back()}>
        <View style={estilos.cuerpo}>
          <ListaPedido />
          <Boton grande texto="Ir a la carta" onPress={() => router.back()} />
        </View>
      </Pantalla>
    );
  }

  const avisos = (
    <>
      {!cotizacion.isError && dif && cambioLineas ? (
        <Aviso
          titulo="El pedido cambió"
          lineas={[
            ...dif.agotados.map((l) => `${l.nombre}: ya no está disponible.`),
            ...dif.cambios.map(
              (c) => `${c.linea.nombre}: antes ${formatearSoles(c.linea.precioUnitario)}, ahora ${formatearSoles(c.precioNuevo)}.`,
            ),
          ]}
          accion={{ texto: dif.agotados.length > 0 ? 'Quitar y actualizar' : 'Aceptar precio nuevo', onPress: aceptar }}
        />
      ) : null}
      {!cotizacion.isError && datos && cambioTotal ? (
        <Aviso
          titulo="El total cambió"
          lineas={[`Antes ${formatearSoles(provisional)}, ahora ${formatearSoles(datos.total_centimos)}.`]}
          accion={{ texto: 'Aceptar nuevo total', onPress: aceptar }}
        />
      ) : null}
    </>
  );

  const cierre = (
    <View style={[estilos.pie, tableta && estilos.pieTableta]}>
      {tableta ? avisos : null}
      <View>
        {confirmado && datos.tasa_pb === 0 ? null : confirmado ? (
          <View style={estilos.entre}>
            <Texto color={tema.color.apagado}>Base {formatearSoles(datos.base_centimos)}</Texto>
            <Texto color={tema.color.apagado}>
              IGV {formatearTasa(datos.tasa_pb)} {formatearSoles(datos.impuesto_centimos)}
            </Texto>
          </View>
        ) : (
          <Texto color={tema.color.apagado}>{cotizacion.isFetching ? 'Confirmando total' : 'Total por confirmar'}</Texto>
        )}
        <View style={estilos.entre}>
          <Texto tipo="fuerte" tamano={20} style={estilos.palabraTotal}>
            Total
          </Texto>
          <Texto tipo="titular" tamano={tableta ? 72 : 60} numberOfLines={1} adjustsFontSizeToFit style={estilos.monto}>
            {total}
          </Texto>
        </View>
      </View>
      {cotizacion.isError ? (
        <Boton
          variante="secundario"
          texto={faltaOpcion ? 'Completar pedido' : 'Reintentar'}
          onPress={() => (faltaOpcion ? router.replace('/preguntas') : void cotizacion.refetch())}
          cargando={cotizacion.isFetching}
        />
      ) : null}
      <Boton
        grande
        texto={puedeCobrar ? `Cobrar ${total}` : 'Pasar a caja'}
        onPress={puedeCobrar ? cobrar : pasarACaja}
        deshabilitado={!confirmado && !cotizacion.isLoading}
        cargando={cotizacion.isLoading}
      />
    </View>
  );

  return (
    <Pantalla titulo="Su pedido" onAtras={() => router.back()}>
      <View style={[estilos.columnas, tableta && estilos.fila]}>
        <ScrollView ref={arriba} style={estilos.flexible} contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
          {puedeCobrar ? <ElegirComprobante mostrarError={incompleto === comprobante.tipo} /> : null}
          <View style={estilos.datos}>
            {opciones.atenciones.length > 1 ? (
              <Boton
                variante="secundario"
                icono="cambiar"
                texto={atencion === 'llevar' ? 'Para llevar' : 'Para comer aquí'}
                onPress={() => pedido.atencion(atencion === 'llevar' ? 'aqui' : 'llevar')}
                style={estilos.dato}
              />
            ) : null}
            {opciones.pedir_nombre ? (
              <Boton
                variante="secundario"
                icono="persona"
                texto={pedido.nombreCliente || 'Sin nombre'}
                onPress={() => {
                  pedido.nombrar(null);
                  router.replace('/preguntas');
                }}
                style={estilos.dato}
              />
            ) : null}
          </View>
          {tableta ? null : avisos}
          <ListaPedido />
          <Boton variante="texto" icono="mas" texto="Agregar algo más" onPress={() => router.back()} />
        </ScrollView>
        {cierre}
      </View>
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
  flexible: { flex: 1 },
  columnas: { flex: 1 },
  fila: { flexDirection: 'row' },
  cuerpo: { padding: 16, gap: 14 },
  datos: { flexDirection: 'row', gap: 10 },
  dato: { flex: 1, paddingHorizontal: 12 },
  pie: {
    padding: 16,
    gap: 12,
    backgroundColor: tema.color.superficie,
    borderTopWidth: 1,
    borderTopColor: tema.color.borde,
  },
  pieTableta: { width: 420, borderTopWidth: 0, borderLeftWidth: 1, borderLeftColor: tema.color.borde, justifyContent: 'flex-end' },
  entre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 },
  palabraTotal: { paddingBottom: 8 },
  monto: { flexShrink: 1, textAlign: 'right' },
}));
