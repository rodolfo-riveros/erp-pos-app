import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useCarta } from '@/api/consultas';
import type { Carta } from '@/api/esquemas';
import { enviarNoEntendido } from '@/api/servicios';
import { usePedido } from '@/features/carrito/usePedido';
import { buscarTarjeta, tarjetasDe } from '@/features/carta/carta';
import { aplicarVoz } from '@/features/voz/aplicarVoz';
import { interpretarMejor, type ResultadoVoz } from '@/features/voz/interpretar';
import { useDictado } from '@/features/voz/useDictado';
import { crearEstilos, tema } from '@/tema/tema';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { FotoProducto } from '@/ui/FotoProducto';
import { Icono } from '@/ui/Icono';
import { Cargando, Pantalla } from '@/ui/Pantalla';
import { Seleccion } from '@/ui/Seleccion';
import { Texto } from '@/ui/Texto';
import { useTostadaSi } from '@/ui/tostadas';

const TITULO = { agregar: 'Esto entendí', quitar: 'Voy a quitar', cambiar_cantidad: 'Voy a cambiar' } as const;
const BOTON = { agregar: 'Agregar al pedido', quitar: 'Quitar del pedido', cambiar_cantidad: 'Cambiar cantidad' } as const;

function Dictado({ carta }: { carta: Carta }) {
  const lineas = usePedido((s) => s.lineas);
  const definir = usePedido((s) => s.definir);
  const atencion = usePedido((s) => s.atencion);
  const nombrar = usePedido((s) => s.nombrar);
  const [escrito, setEscrito] = useState('');
  const [dicho, setDicho] = useState('');
  const [resultado, setResultado] = useState<ResultadoVoz | null>(null);
  const [elegidas, setElegidas] = useState<Record<number, string>>({});

  const frases = useMemo(() => tarjetasDe(carta).flatMap((t) => [t.variante.nombre, ...t.producto.sinonimos]), [carta]);

  const procesar = useCallback(
    (textos: string[]) => {
      const { texto, resultado: r } = interpretarMejor(textos, carta, usePedido.getState().lineas);
      setDicho(texto);
      setResultado(r);
      setElegidas({});
      const sueltas = r.noEntendido.map((n) => n.texto);
      // Solo texto y sin esperar respuesta: no debe frenar al cajero.
      if (sueltas.length > 0) enviarNoEntendido(sueltas).catch(() => {});
    },
    [carta],
  );
  const { oyendo, texto, error, empezar, detener, cancelar } = useDictado(frases, procesar);

  const iniciado = useRef(false);
  useEffect(() => {
    if (!iniciado.current) {
      iniciado.current = true;
      void empezar();
    }
  }, [empezar]);
  useEffect(() => cancelar, [cancelar]);

  const escuchar = () => {
    if (oyendo) {
      detener();
      return;
    }
    setResultado(null);
    void empezar();
  };

  const nombre = (productoId: string, varianteId: string) => buscarTarjeta(carta, productoId, varianteId);
  const conProductos = resultado !== null && (resultado.lineas.length > 0 || Object.keys(elegidas).length > 0);
  // «Para llevar» o «a nombre de Juan», sin productos, también es un pedido de cambio.
  const conDatos = resultado !== null && (resultado.tipoAtencion !== null || resultado.nombre !== null);
  const hayAlgo = conProductos || conDatos;
  const nadaQueQuitar = resultado !== null && resultado.accion !== 'agregar' && resultado.lineas.length === 0 && !conDatos;

  const ejemplo = carta?.productos.find((p) => p.disponible)?.nombre.toLowerCase();
  const sinPistas = resultado !== null && resultado.noEntendido.length === 0;
  useTostadaSi(
    'voz',
    error && !resultado
      ? { tipo: 'error', icono: 'microfono', titulo: error }
      : sinPistas && nadaQueQuitar
        ? { tipo: 'aviso', icono: 'microfono', titulo: 'Eso no está en el pedido' }
        : sinPistas && !hayAlgo
          ? { tipo: 'aviso', icono: 'microfono', titulo: 'No entendí ningún producto', detalle: ejemplo ? `Pruebe con «dos ${ejemplo}».` : undefined }
          : null,
  );

  const confirmar = () => {
    if (!resultado) return;
    definir(aplicarVoz(resultado, elegidas, lineas, carta));
    if (resultado.tipoAtencion) atencion(resultado.tipoAtencion);
    if (resultado.nombre) nombrar(resultado.nombre);
    router.back();
  };

  return (
    <>
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        <View style={estilos.escucha}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={oyendo ? 'Terminar dictado' : 'Dictar pedido'}
            onPress={escuchar}
            style={({ pressed }) => [estilos.microfono, oyendo && estilos.oyendo, pressed && estilos.presionado]}>
            <Icono nombre={oyendo ? 'detener' : 'microfono'} tamano={52} color={tema.color.sobreMarca} />
          </Pressable>
          <Texto tipo="media" color={tema.color.apagado} accessibilityLiveRegion="polite">
            {oyendo ? 'Escuchando' : 'Toque para dictar'}
          </Texto>
          {oyendo || dicho ? (
            <Texto tipo="titular" tamano={30} style={estilos.centro}>
              {oyendo ? texto || '…' : dicho}
            </Texto>
          ) : null}
        </View>

        {resultado ? (
          <>
            {resultado.lineas.length > 0 || conDatos ? (
              <View style={estilos.propuesta}>
                <Texto tipo="fuerte" tamano={18}>
                  {resultado.lineas.length > 0 ? TITULO[resultado.accion] : 'Esto entendí'}
                </Texto>
                {resultado.lineas.map((l, i) => {
                  const t = nombre(l.productoId, l.varianteId);
                  const opciones = t?.producto.grupos.flatMap((g) => g.opciones).filter((o) => l.opciones.includes(o.id)) ?? [];
                  const detalle = [...opciones.map((o) => o.nombre), l.nota].filter(Boolean).join(', ');
                  return (
                    <View key={i} style={estilos.linea}>
                      <View style={estilos.foto}>
                        <FotoProducto fotoUrl={t?.variante.foto_url ?? null} ilustracion={t?.variante.ilustracion ?? null} tamano={42} />
                      </View>
                      <Texto tipo="titular" tamano={26} style={estilos.cantidad}>
                        {l.cantidad}
                      </Texto>
                      <View style={estilos.flexible}>
                        <Texto tipo="fuerte" tamano={17}>
                          {t?.variante.nombre}
                        </Texto>
                        {detalle ? <Texto color={tema.color.apagado}>{detalle}</Texto> : null}
                        {l.confianza === 'media' ? (
                          <Texto tamano={15} color={tema.color.aviso}>
                            Revise que sea esto
                          </Texto>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
                {resultado.tipoAtencion ? (
                  <Texto tipo="media">{resultado.tipoAtencion === 'llevar' ? 'Para llevar' : 'Para comer aquí'}</Texto>
                ) : null}
                {resultado.nombre ? <Texto tipo="media">A nombre de {resultado.nombre}</Texto> : null}
              </View>
            ) : null}

            {resultado.noEntendido.map((n, i) => (
              <View key={i} style={estilos.duda}>
                <Texto tipo="fuerte" tamano={18} color={tema.color.aviso}>
                  {n.sugerencias.length > 0 ? `«${n.texto}»: ¿cuál es?` : `«${n.texto}» no está en la carta`}
                </Texto>
                {n.sugerencias.length > 0 ? (
                  <Seleccion
                    fila
                    opciones={n.sugerencias.map((clave) => {
                      const [p = '', v = ''] = clave.split('/');
                      return { valor: clave, texto: nombre(p, v)?.variante.nombre ?? clave };
                    })}
                    valor={elegidas[i] ?? null}
                    onElegir={(clave) => setElegidas((e) => ({ ...e, [i]: clave }))}
                  />
                ) : null}
              </View>
            ))}
          </>
        ) : null}

        <Campo
          etiqueta="También puede escribirlo"
          placeholder={ejemplo ? `Dos ${ejemplo}` : undefined}
          value={escrito}
          onChangeText={setEscrito}
          returnKeyType="done"
          onFocus={cancelar}
          onSubmitEditing={() => {
            if (escrito.trim()) procesar([escrito]);
          }}
        />
      </ScrollView>
      <View style={estilos.pie}>
        {hayAlgo && resultado ? (
          <Boton grande texto={conProductos ? BOTON[resultado.accion] : 'Guardar'} onPress={confirmar} />
        ) : (
          <Boton
            grande
            variante="secundario"
            texto="Interpretar lo escrito"
            onPress={() => procesar([escrito])}
            deshabilitado={!escrito.trim()}
          />
        )}
      </View>
    </>
  );
}

export default function Voz() {
  const carta = useCarta().data;
  return (
    <Pantalla angosta titulo="Dictar pedido" onAtras={() => router.back()}>
      {carta ? <Dictado carta={carta} /> : <Cargando texto="Abriendo la carta" />}
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
  flexible: { flex: 1 },
  centro: { textAlign: 'center' },
  cuerpo: { padding: 16, gap: 16, flexGrow: 1 },
  escucha: { alignItems: 'center', gap: 12, paddingVertical: 8 },
  microfono: {
    width: 116,
    height: 116,
    borderRadius: 58,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tema.color.marca,
  },
  oyendo: { backgroundColor: tema.color.tinta, borderWidth: 6, borderColor: tema.color.acento },
  presionado: { transform: [{ scale: 0.96 }] },
  propuesta: {
    gap: 12,
    padding: 16,
    borderRadius: tema.radio.grande,
    borderWidth: 1,
    borderColor: tema.color.borde,
    backgroundColor: tema.color.superficie,
  },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  foto: { width: 52, height: 52, borderRadius: tema.radio.chico, overflow: 'hidden', backgroundColor: tema.color.platillo },
  cantidad: { minWidth: 26, textAlign: 'center' },
  duda: { gap: 12, padding: 16, borderRadius: tema.radio.grande, backgroundColor: tema.color.fondoAviso },
  pie: { padding: 16 },
}));
