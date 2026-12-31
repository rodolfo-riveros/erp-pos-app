import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCaja } from '@/api/consultas';
import { mensajeDeError } from '@/api/errores';
import { NOMBRE_MEDIO } from '@/features/cobro/pagos';
import { NOMBRE_COMPROBANTE } from '@/features/comprobante/comprobante';
import { useImpresion } from '@/features/impresion/useImpresion';
import { useSesion } from '@/features/sesion/useSesion';
import { masPedidos, resumenTurno } from '@/features/ventas/resumen';
import { formatearSoles } from '@/lib/dinero';
import { fechaHoraLima } from '@/lib/fechas';
import { ANCHO_TABLETA, crearEstilos, tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Icono } from '@/ui/Icono';
import { Texto } from '@/ui/Texto';

function Barra({ nombre, valor, parte }: { nombre: string; valor: string; parte: number }) {
  return (
    <View style={estilos.dato} accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <View style={estilos.filaDato}>
        <Texto tamano={17} style={estilos.flexible} numberOfLines={1}>
          {nombre}
        </Texto>
        <Texto tipo="fuerte" tamano={17}>
          {valor}
        </Texto>
      </View>
      <View style={estilos.riel}>
        <View style={[estilos.relleno, { width: `${Math.max(2, Math.round(parte * 100))}%` }]} />
      </View>
    </View>
  );
}

export default function Ventas() {
  const tableta = useWindowDimensions().width >= ANCHO_TABLETA;
  const puede = useSesion((s) => s.sesion?.persona.puede_cobrar ?? false);
  const recientes = useImpresion((s) => s.recientes);
  const caja = useCaja();
  const turno = puede ? caja.data?.turno : null;
  const resumen = turno ? resumenTurno(turno) : null;
  const pedidos = masPedidos(recientes);
  const tope = pedidos[0]?.cantidad ?? 1;

  return (
    <SafeAreaView style={estilos.fondo} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={estilos.cuerpo}
        refreshControl={<RefreshControl refreshing={caja.isRefetching} onRefresh={() => void caja.refetch()} colors={[tema.color.marca]} />}>
        <Texto tipo="titular" tamano={38} accessibilityRole="header">
          Ventas
        </Texto>

        <View style={[estilos.columnas, tableta && estilos.enFila]}>
          <View style={[estilos.columna, tableta && estilos.flexible]}>
            {puede && !caja.data && caja.isError ? (
              <Aviso titulo={mensajeDeError(caja.error)} accion={{ texto: 'Reintentar', onPress: () => void caja.refetch() }} />
            ) : null}
            {puede && caja.data && !turno ? (
              <Aviso
                icono="caja"
                titulo="La caja está cerrada"
                lineas={['Ábrala para empezar a sumar las ventas del turno.']}
                accion={{ texto: 'Abrir caja', onPress: () => router.push('/caja') }}
              />
            ) : null}

            {turno && resumen ? (
              <>
                <View style={estilos.total}>
                  <Texto tipo="media" color={tema.color.sobreMarca}>
                    Turno desde el {fechaHoraLima(turno.abierta_en)}
                  </Texto>
                  <Texto tipo="titular" tamano={60} color={tema.color.sobreMarca} numberOfLines={1} adjustsFontSizeToFit>
                    {formatearSoles(resumen.total)}
                  </Texto>
                  <View style={estilos.cifras}>
                    <View style={estilos.flexible}>
                      <Texto tipo="titular" tamano={28} color={tema.color.sobreMarca}>
                        {resumen.ventas}
                      </Texto>
                      <Texto color={tema.color.sobreMarca}>{resumen.ventas === 1 ? 'pedido cobrado' : 'pedidos cobrados'}</Texto>
                    </View>
                    <View style={estilos.flexible}>
                      <Texto tipo="titular" tamano={28} color={tema.color.sobreMarca}>
                        {formatearSoles(resumen.promedio)}
                      </Texto>
                      <Texto color={tema.color.sobreMarca}>promedio por pedido</Texto>
                    </View>
                  </View>
                </View>

                {resumen.ventas > 0 ? (
                  <View style={estilos.tarjeta}>
                    <Texto tipo="fuerte" tamano={18}>
                      Cómo pagaron
                    </Texto>
                    {turno.ventas_por_medio.map((v) => (
                      <Barra
                        key={v.medio}
                        nombre={NOMBRE_MEDIO[v.medio]}
                        valor={formatearSoles(v.total_centimos)}
                        parte={resumen.total === 0 ? 0 : v.total_centimos / resumen.total}
                      />
                    ))}
                    <View style={estilos.linea} />
                    {turno.ventas_por_comprobante.map((v) => (
                      <View key={v.tipo} style={estilos.filaDato}>
                        <Texto tamano={17} style={estilos.flexible}>
                          {NOMBRE_COMPROBANTE[v.tipo]} ({v.cantidad})
                        </Texto>
                        <Texto tipo="fuerte" tamano={17}>
                          {formatearSoles(v.total_centimos)}
                        </Texto>
                      </View>
                    ))}
                  </View>
                ) : null}
                <Boton variante="secundario" icono="caja" texto="Ver o cerrar caja" onPress={() => router.push('/caja')} />
              </>
            ) : null}

            {pedidos.length > 0 ? (
              <View style={estilos.tarjeta}>
                <Texto tipo="fuerte" tamano={18}>
                  Lo más pedido
                </Texto>
                {pedidos.map((p) => (
                  <Barra key={p.nombre} nombre={p.nombre} valor={String(p.cantidad)} parte={p.cantidad / tope} />
                ))}
                <Texto tamano={14} color={tema.color.apagado}>
                  Según los últimos pedidos de este equipo.
                </Texto>
              </View>
            ) : null}
          </View>

          <View style={[estilos.columna, tableta && estilos.flexible]}>
            <Texto tipo="fuerte" tamano={20}>
              Últimos pedidos
            </Texto>
            {recientes.length === 0 ? (
              <Texto color={tema.color.apagado}>Aquí verá los pedidos cobrados, para revisarlos o reimprimirlos.</Texto>
            ) : (
              <View style={estilos.lista}>
                {recientes.map(({ documento, venta }, i) => (
                  <Pressable
                    key={venta.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Pedido ${documento.numero_pedido}, ${formatearSoles(documento.total_centimos)}. Ver o reimprimir`}
                    onPress={() => router.push({ pathname: '/venta', params: { id: venta.id } })}
                    style={({ pressed }) => [estilos.reciente, i > 0 && estilos.conLinea, pressed && estilos.presionado]}>
                    <Texto tipo="titular" tamano={30} style={estilos.numero}>
                      {documento.numero_pedido}
                    </Texto>
                    <View style={estilos.flexible}>
                      <Texto tipo="fuerte" tamano={16} numberOfLines={1}>
                        {documento.items.map((x) => `${x.cantidad} x ${x.descripcion}`).join(', ')}
                      </Texto>
                      <Texto tamano={15} color={tema.color.apagado} numberOfLines={1}>
                        {[
                          venta.estado === 'anulada' ? 'Anulada' : NOMBRE_COMPROBANTE[documento.comprobante.tipo],
                          venta.comprobante.estado === 'rechazado' ? 'rechazada por SUNAT' : documento.nombre_cliente,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </Texto>
                    </View>
                    <Texto tipo="fuerte" tamano={17}>
                      {formatearSoles(documento.total_centimos)}
                    </Texto>
                    <View style={estilos.girado}>
                      <Icono nombre="atras" tamano={18} color={tema.color.apagado} />
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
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
  columnas: { gap: 20 },
  enFila: { flexDirection: 'row', alignItems: 'flex-start' },
  columna: { gap: 14 },
  total: { padding: 20, borderRadius: tema.radio.grande, backgroundColor: tema.color.marca },
  cifras: { flexDirection: 'row', gap: 16, marginTop: 10 },
  tarjeta: {
    gap: 12,
    padding: 16,
    borderRadius: tema.radio.grande,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
  },
  dato: { gap: 6 },
  filaDato: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  riel: { height: 8, borderRadius: 4, backgroundColor: tema.color.controlSuave, overflow: 'hidden' },
  relleno: { height: 8, borderRadius: 4, backgroundColor: tema.color.acento },
  linea: { height: 1, backgroundColor: tema.color.borde },
  lista: {
    borderRadius: tema.radio.grande,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
    overflow: 'hidden',
  },
  reciente: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 72, paddingHorizontal: 14 },
  conLinea: { borderTopWidth: 1, borderTopColor: tema.color.borde },
  presionado: { backgroundColor: tema.color.controlSuave },
  numero: { minWidth: 34 },
  girado: { transform: [{ rotate: '180deg' }] },
}));
