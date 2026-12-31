import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';

import { useCarta } from '@/api/consultas';
import { mensajeDeError } from '@/api/errores';
import { ListaPedido } from '@/features/carrito/ListaPedido';
import { contarUnidades, crearLinea, totalProvisional } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { TarjetaProducto } from '@/features/carta/TarjetaProducto';
import { filtrarTarjetas, grupoPendiente, tarjetasDe, type Tarjeta } from '@/features/carta/carta';
import { useSesion } from '@/features/sesion/useSesion';
import { formatearSoles } from '@/lib/dinero';
import { ANCHO_TABLETA, tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { BotonIcono } from '@/ui/BotonIcono';
import { Icono } from '@/ui/Icono';
import { Cargando, Pantalla } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';

const PANEL = 380;

export default function CartaPantalla() {
  const { categoria: inicial } = useLocalSearchParams<{ categoria?: string }>();
  const { width } = useWindowDimensions();
  const tableta = width >= ANCHO_TABLETA;
  const columnas = Math.max(2, Math.floor((tableta ? width - PANEL : width) / 230));

  const carta = useCarta();
  const enLinea = useSesion((s) => s.enLinea);
  const lineas = usePedido((s) => s.lineas);
  const agregar = usePedido((s) => s.agregar);
  const [texto, setTexto] = useState('');
  const [categoria, setCategoria] = useState<string | null>(inicial ?? null);

  const tarjetas = useMemo(() => (carta.data ? tarjetasDe(carta.data) : []), [carta.data]);
  const visibles = useMemo(() => filtrarTarjetas(tarjetas, texto, categoria), [tarjetas, texto, categoria]);
  const buscando = texto.trim() !== '';
  // El producto estrella ocupa todo el ancho, solo al recorrer la carta completa.
  const estrella = buscando || categoria !== null ? undefined : visibles.find((t) => t.variante.destacado && t.disponible);
  const resto = estrella ? visibles.filter((t) => t !== estrella) : visibles;

  const unidades = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const l of lineas) {
      const clave = `${l.productoId}/${l.varianteId}`;
      cuenta.set(clave, (cuenta.get(clave) ?? 0) + l.cantidad);
    }
    return cuenta;
  }, [lineas]);

  const elegir = useCallback(
    (t: Tarjeta) => {
      if (grupoPendiente(t.producto, t.variante.id, [])) {
        router.push({ pathname: '/opciones', params: { producto: t.producto.id, variante: t.variante.id } });
      } else {
        agregar(crearLinea(t, []));
      }
    },
    [agregar],
  );

  const total = formatearSoles(totalProvisional(lineas));
  const cuenta = contarUnidades(lineas);
  const continuar = () => router.push('/preguntas');
  const barra = useRef<ScrollViewInstance>(null);
  const categorias = [{ id: null, nombre: 'Todo' }, ...(carta.data?.categorias ?? [])];

  return (
    <Pantalla>
      <View style={estilos.columnas}>
        <View style={estilos.principal}>
          <View style={estilos.barra}>
            <BotonIcono icono="atras" etiqueta="Volver al inicio" onPress={() => router.back()} />
            <View style={estilos.buscador}>
              <Icono nombre="buscar" color={tema.color.apagado} />
              <TextInput
                accessibilityLabel="Buscar en la carta"
                placeholder="Buscar en la carta"
                placeholderTextColor={tema.color.apagado}
                selectionColor={tema.color.marca}
                maxFontSizeMultiplier={1.3}
                value={texto}
                onChangeText={setTexto}
                autoCorrect={false}
                returnKeyType="search"
                style={estilos.entrada}
              />
              {buscando ? <BotonIcono icono="cerrar" etiqueta="Borrar búsqueda" onPress={() => setTexto('')} /> : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dictar pedido"
              onPress={() => router.push('/voz')}
              style={({ pressed }) => [estilos.microfono, pressed && { backgroundColor: tema.color.marcaPresionada }]}>
              <Icono nombre="microfono" tamano={32} color={tema.color.sobreMarca} />
            </Pressable>
          </View>

          <View>
            <ScrollView
              ref={barra}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={estilos.categorias}>
              {categorias.map((c) => {
                const activa = !buscando && c.id === categoria;
                return (
                  <Pressable
                    key={c.nombre}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: activa }}
                    onPress={() => {
                      setCategoria(c.id);
                      setTexto('');
                    }}
                    onLayout={({ nativeEvent }) => {
                      // Quien llega desde un acceso del inicio ve la categoría elegida, aunque esté al final.
                      if (c.id !== null && c.id === inicial) barra.current?.scrollTo({ x: Math.max(0, nativeEvent.layout.x - 40), animated: false });
                    }}
                    style={[estilos.categoria, activa && estilos.categoriaActiva]}>
                    <Texto tipo="fuerte" tamano={18} color={activa ? tema.color.marca : tema.color.apagado}>
                      {c.nombre}
                    </Texto>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {!enLinea ? (
            <Aviso
              icono="sinInternet"
              titulo="Sin conexión"
              lineas={['Puede seguir armando el pedido. Todavía no se puede cobrar.']}
              style={estilos.aviso}
            />
          ) : null}

          {carta.data ? (
            <FlatList
              key={columnas}
              data={resto}
              numColumns={columnas}
              keyExtractor={(t) => t.clave}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={estilos.lista}
              columnWrapperStyle={estilos.filaTarjetas}
              ListHeaderComponent={
                estrella ? (
                  <TarjetaProducto ancha tarjeta={estrella} unidades={unidades.get(estrella.clave) ?? 0} onElegir={elegir} />
                ) : undefined
              }
              renderItem={({ item }) => (
                <View style={{ width: `${(100 - (columnas - 1) * 2) / columnas}%` }}>
                  <TarjetaProducto tarjeta={item} unidades={unidades.get(item.clave) ?? 0} onElegir={elegir} />
                </View>
              )}
              ListEmptyComponent={
                estrella ? undefined : (
                  <View style={estilos.vacio}>
                    <Texto tipo="titular" tamano={26}>
                      No está en la carta
                    </Texto>
                    <Texto color={tema.color.apagado}>Pruebe con otra palabra o revise las categorías.</Texto>
                    {buscando ? <Boton variante="secundario" texto="Ver toda la carta" onPress={() => { setTexto(''); setCategoria(null); }} /> : null}
                  </View>
                )
              }
            />
          ) : carta.isError ? (
            <Aviso
              titulo="No se pudo abrir la carta"
              lineas={[mensajeDeError(carta.error)]}
              accion={{ texto: 'Reintentar', onPress: () => void carta.refetch() }}
              style={estilos.aviso}
            />
          ) : (
            <Cargando texto="Abriendo la carta" />
          )}

          {!tableta ? (
            <View style={estilos.pie}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ver pedido: ${cuenta} productos, ${total}`}
                disabled={cuenta === 0}
                onPress={() => router.push('/pedido')}
                style={estilos.verPedido}>
                <View style={estilos.cuenta}>
                  <Texto tipo="titular" tamano={22}>
                    {cuenta}
                  </Texto>
                </View>
                <View style={estilos.flexible}>
                  <Texto tipo="titular" tamano={28} color={tema.color.sobreTinta} numberOfLines={1}>
                    {total}
                  </Texto>
                  <Texto tamano={14} color={tema.color.sobreTintaSuave} accessibilityLiveRegion="polite">
                    {cuenta === 0 ? 'Pedido vacío' : 'Ver pedido'}
                  </Texto>
                </View>
              </Pressable>
              <Boton texto="Continuar" onPress={continuar} deshabilitado={cuenta === 0} />
            </View>
          ) : null}
        </View>

        {tableta ? (
          <View style={estilos.panel}>
            <Texto tipo="titular" tamano={30} style={estilos.tituloPanel}>
              Pedido
            </Texto>
            <ScrollView style={estilos.flexible} contentContainerStyle={estilos.contenidoPanel}>
              <ListaPedido />
            </ScrollView>
            <View style={estilos.piePanel}>
              <View style={estilos.total}>
                <Texto tipo="fuerte" tamano={18}>
                  Total
                </Texto>
                <Texto tipo="titular" tamano={42}>
                  {total}
                </Texto>
              </View>
              <Boton grande texto="Continuar" onPress={continuar} deshabilitado={cuenta === 0} />
            </View>
          </View>
        ) : null}
      </View>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  flexible: { flex: 1 },
  columnas: { flex: 1, flexDirection: 'row' },
  principal: { flex: 1 },
  barra: { flexDirection: 'row', alignItems: 'center', paddingRight: 16, paddingLeft: 4, paddingTop: 8 },
  buscador: {
    flex: 1,
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    gap: 8,
    borderRadius: tema.radio.medio,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
  },
  microfono: {
    width: 72,
    height: 60,
    marginLeft: 10,
    borderRadius: tema.radio.medio,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tema.color.marca,
  },
  entrada: { flex: 1, height: 58, fontFamily: tema.letra.media, fontSize: 18, color: tema.color.tinta },
  categorias: { paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: tema.color.borde, flexGrow: 1 },
  categoria: {
    minHeight: tema.toque,
    minWidth: tema.toque,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'transparent',
  },
  categoriaActiva: { borderBottomColor: tema.color.marca },
  aviso: { margin: 16, marginBottom: 0 },
  lista: { padding: 16, gap: 12 },
  filaTarjetas: { justifyContent: 'flex-start', columnGap: '2%' },
  vacio: { paddingVertical: 32, alignItems: 'center', gap: 10 },
  pie: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: tema.color.tinta,
  },
  verPedido: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: tema.toque },
  cuenta: {
    minWidth: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tema.color.platillo,
  },
  panel: { width: PANEL, borderLeftWidth: 1, borderLeftColor: tema.color.borde },
  tituloPanel: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 10 },
  contenidoPanel: { paddingHorizontal: 16, paddingBottom: 16 },
  piePanel: { padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: tema.color.borde, backgroundColor: tema.color.superficie },
  total: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
});
