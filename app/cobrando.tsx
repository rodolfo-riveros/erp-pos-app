import { useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { mensajeDeError } from '@/api/errores';
import type { Venta } from '@/api/esquemas';
import { crearVenta, leerImpresion, leerVenta, registrarPago } from '@/api/servicios';
import { usePedido } from '@/features/carrito/usePedido';
import { ejecutarIntento, esDudoso } from '@/features/cobro/cobrar';
import { useCobro } from '@/features/cobro/useCobro';
import { useImpresion } from '@/features/impresion/useImpresion';
import { tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Cargando, Pantalla } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';

const REINTENTO_MS = 3_000;
const SERVICIO = { crear: crearVenta, pagar: registrarPago, leer: leerVenta };

/** Registra el cobro. Si la conexión falla, insiste con las mismas claves hasta saber qué pasó. */
export default function Cobrando() {
  const consultas = useQueryClient();
  const intento = useCobro((s) => s.intento);
  // Al terminar se limpia el intento mientras se cambia de pantalla: solo cuenta si faltaba al entrar.
  const [habiaIntento] = useState(() => intento !== null);
  const [vueltas, setVueltas] = useState(0);
  const [rechazo, setRechazo] = useState<string | null>(null);
  const trabajando = useRef(false);
  const terminado = useRef(false);

  const intentar = useCallback(async () => {
    const actual = useCobro.getState().intento;
    if (!actual || trabajando.current || terminado.current) return;
    trabajando.current = true;
    try {
      const venta: Venta = await ejecutarIntento(actual, SERVICIO, async (id) => useCobro.getState().ventaCreada(id));
      const documento = await leerImpresion(venta.id);
      terminado.current = true;
      useImpresion.getState().recordar(documento, venta);
      void consultas.invalidateQueries({ queryKey: ['caja'] });
      router.replace({ pathname: '/listo', params: { id: venta.id } });
      useCobro.getState().limpiar();
      usePedido.getState().vaciar();
    } catch (e) {
      if (esDudoso(e)) setVueltas((v) => v + 1);
      else setRechazo(mensajeDeError(e));
    } finally {
      trabajando.current = false;
    }
  }, [consultas]);

  useEffect(() => {
    if (rechazo) return;
    const reloj = setTimeout(() => void intentar(), vueltas === 0 ? 0 : REINTENTO_MS);
    return () => clearTimeout(reloj);
  }, [vueltas, rechazo, intentar]);

  // Mientras no se sabe el resultado no se puede salir: se evitaría cobrar dos veces.
  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => s.remove();
  }, []);

  if (!habiaIntento) return <Redirect href="/" />;

  if (rechazo) {
    const ventaCreada = !!intento?.ventaId;
    return (
      <Pantalla angosta>
        <View style={estilos.cuerpo}>
          <Texto tipo="titular" tamano={44}>
            No se registró el cobro
          </Texto>
          <Aviso
            titulo={rechazo}
            lineas={[ventaCreada ? 'Avise al administrador antes de volver a cobrar.' : 'No se emitió ningún comprobante. El pedido sigue guardado.']}
          />
          {ventaCreada ? <Boton grande texto="Consultar otra vez" onPress={() => setRechazo(null)} /> : null}
          <Boton
            grande
            variante={ventaCreada ? 'secundario' : 'principal'}
            texto="Revisar el pedido"
            onPress={() => {
              terminado.current = true;
              router.dismissTo('/resumen');
              useCobro.setState({ intento: null });
            }}
          />
        </View>
      </Pantalla>
    );
  }

  return (
    <Pantalla angosta>
      <Cargando texto={vueltas === 0 ? 'Registrando el pago' : 'Verificando el pago'} />
      {vueltas > 0 ? (
        <View style={estilos.cuerpoAviso}>
          <Aviso
            icono="sinInternet"
            titulo="No vuelva a cobrar"
            lineas={['Se perdió la conexión y estamos verificando si el pago quedó registrado. Seguimos intentando solos.']}
          />
          <Texto color={tema.color.apagado} style={estilos.centro}>
            Intento {vueltas + 1}
          </Texto>
        </View>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { flex: 1, justifyContent: 'center', padding: 20, gap: 16 },
  cuerpoAviso: { padding: 20, gap: 12 },
  centro: { textAlign: 'center' },
});
