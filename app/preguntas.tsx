import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useCarta } from '@/api/consultas';
import { mensajeDeError } from '@/api/errores';
import { crearLinea } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { useNegocio } from '@/features/negocio/useNegocio';
import { MarcoPregunta } from '@/features/preguntas/Pregunta';
import { PreguntaOpcion } from '@/features/preguntas/PreguntaOpcion';
import { siguientePregunta } from '@/features/preguntas/preguntas';
import { formatearSoles } from '@/lib/dinero';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { BotonOpcion } from '@/ui/BotonOpcion';
import { Campo } from '@/ui/Campo';
import { Cargando, Pantalla } from '@/ui/Pantalla';

export default function Preguntas() {
  const carta = useCarta();
  const pedido = usePedido();
  const opciones = useNegocio((s) => s.opciones);
  const [nombre, setNombre] = useState('');
  const pregunta = carta.data ? siguientePregunta(pedido, carta.data, opciones) : null;
  const terminado = carta.data !== undefined && pregunta === null;

  useEffect(() => {
    if (terminado) router.replace('/resumen');
  }, [terminado]);

  if (!pregunta) {
    return (
      <Pantalla angosta onAtras={() => router.back()}>
        {carta.isError && !carta.data ? (
          <ScrollView contentContainerStyle={estilos.aviso}>
            <Aviso
              titulo="No se pudo continuar"
              lineas={[mensajeDeError(carta.error)]}
              accion={{ texto: 'Reintentar', onPress: () => void carta.refetch() }}
            />
          </ScrollView>
        ) : (
          <Cargando texto="Un momento" />
        )}
      </Pantalla>
    );
  }

  return (
    <Pantalla angosta onAtras={() => router.back()} contexto={pregunta.tipo === 'opcion' ? pregunta.linea.nombre : undefined}>
      {pregunta.tipo === 'opcion' ? (
        <PreguntaOpcion
          key={`${pregunta.linea.clave}/${pregunta.grupo.id}`}
          grupo={pregunta.grupo}
          onElegir={(nuevas) => {
            const { linea, tarjeta } = pregunta;
            const nueva = crearLinea(tarjeta, [...linea.opciones, ...nuevas], linea.cantidad);
            pedido.reemplazar(linea.clave, { ...nueva, nota: linea.nota });
          }}
        />
      ) : null}

      {pregunta.tipo === 'sugerencia' ? (
        <MarcoPregunta
          titulo="¿Desea agregar una bebida?"
          pie={<Boton grande variante="secundario" texto="No, gracias" onPress={pedido.verSugerencia} />}>
          {pregunta.bebidas.map((t) => (
            <BotonOpcion
              key={t.clave}
              texto={t.variante.nombre}
              detalle={formatearSoles(t.variante.precio_centimos)}
              fotoUrl={t.variante.foto_url}
              ilustracion={t.variante.ilustracion}
              onPress={() => {
                pedido.agregar(crearLinea(t, []));
                pedido.verSugerencia();
              }}
            />
          ))}
        </MarcoPregunta>
      ) : null}

      {pregunta.tipo === 'nombre' ? (
        <MarcoPregunta
          titulo="¿A nombre de quién?"
          pie={
            <Boton
              grande
              texto={nombre.trim() ? 'Continuar' : 'Seguir sin nombre'}
              onPress={() => pedido.nombrar(nombre)}
            />
          }>
          <Campo
            etiqueta="Nombre del cliente (opcional)"
            value={nombre}
            onChangeText={setNombre}
            maxLength={40}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => pedido.nombrar(nombre)}
            style={estilos.nombre}
          />
        </MarcoPregunta>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({ aviso: { padding: 16 }, nombre: { minHeight: 76, fontSize: 26 } });
