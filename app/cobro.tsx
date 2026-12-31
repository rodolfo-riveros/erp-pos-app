import * as Crypto from 'expo-crypto';
import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { useCaja, useConfiguracion } from '@/api/consultas';
import type { Medio, PagoNuevo } from '@/api/esquemas';
import { aItems, totalProvisional } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { crearIntento } from '@/features/cobro/cobrar';
import { BILLETES, NOMBRE_MEDIO, faltaPagar, pagoConOperacion, pagoEfectivo, sumarPagos } from '@/features/cobro/pagos';
import { useCobro } from '@/features/cobro/useCobro';
import { NOMBRE_COMPROBANTE, aComprobante, errorComprobante } from '@/features/comprobante/comprobante';
import { useSesion } from '@/features/sesion/useSesion';
import { formatearSoles, leerMonto } from '@/lib/dinero';
import { ANCHO_TABLETA, tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { BotonIcono } from '@/ui/BotonIcono';
import { Campo } from '@/ui/Campo';
import { CodigoQr } from '@/ui/CodigoQr';
import { Pantalla } from '@/ui/Pantalla';
import { Seleccion } from '@/ui/Seleccion';
import { Texto } from '@/ui/Texto';

const TEXTO_CONFIRMAR: Record<Exclude<Medio, 'efectivo'>, string> = {
  tarjeta: 'Pago aprobado',
  yape: 'El Yape llegó',
  plin: 'El Plin llegó',
};

export default function Cobro() {
  const tableta = useWindowDimensions().width >= ANCHO_TABLETA;
  const pedido = usePedido();
  const comprobante = useCobro((s) => s.comprobante);
  const empezar = useCobro((s) => s.empezar);
  const enLinea = useSesion((s) => s.enLinea);
  const caja = useCaja();
  const configuracion = useConfiguracion();
  const medios = configuracion.data?.medios_pago ?? [{ medio: 'efectivo' as const, qr: null }];

  const [pagos, setPagos] = useState<PagoNuevo[]>([]);
  const [medio, setMedio] = useState<Medio>('efectivo');
  const [recibido, setRecibido] = useState(0);
  const [montoTexto, setMontoTexto] = useState<string | null>(null);
  const [operacion, setOperacion] = useState('');
  const [error, setError] = useState<string | null>(null);
  /** Se bloquea al primer toque, antes de que React vuelva a dibujar. */
  const enviado = useRef(false);

  const total = totalProvisional(pedido.lineas);
  if (pedido.lineas.length === 0) return <Redirect href="/" />;
  if (errorComprobante(comprobante, total)) return <Redirect href="/comprobante" />;

  const falta = faltaPagar(total, pagos);
  const efectivo = medio === 'efectivo';
  const monto = montoTexto === null ? falta : leerMonto(montoTexto);
  const pago = efectivo ? pagoEfectivo(recibido, falta) : pagoConOperacion(medio, monto, operacion, falta);
  const completa = pago !== null && pago.monto_centimos === falta;
  const bloqueo = !enLinea ? 'red' : caja.data && !caja.data.abierta ? 'caja' : null;

  const limpiarMedio = (nuevo: Medio) => {
    setMedio(nuevo);
    setRecibido(0);
    setMontoTexto(null);
    setOperacion('');
    setError(null);
  };

  const confirmar = () => {
    if (enviado.current) return;
    if (!pago) {
      if (efectivo) setError('Toque los billetes que recibió.');
      else if (monto === null || monto <= 0 || monto > falta) setError(`Escriba un monto de hasta ${formatearSoles(falta)}.`);
      else setError('Anote el número de operación (mínimo 3 caracteres).');
      return;
    }
    const todos = [...pagos, pago];
    if (!completa) {
      setPagos(todos);
      limpiarMedio(medio);
      return;
    }
    enviado.current = true;
    empezar(
      crearIntento(
        {
          tipo_atencion: pedido.tipoAtencion ?? 'aqui',
          nombre_cliente: pedido.nombreCliente || null,
          comprobante: aComprobante(comprobante),
          items: aItems(pedido.lineas),
          total_esperado_centimos: total,
        },
        todos,
        () => Crypto.randomUUID(),
      ),
    );
    router.replace('/cobrando');
  };

  const qr = medios.find((m) => m.medio === medio)?.qr;

  return (
    <Pantalla titulo="Cobro" contexto={NOMBRE_COMPROBANTE[comprobante.tipo]} onAtras={() => router.back()}>
      <View style={[estilos.columnas, tableta && estilos.enFila]}>
        <ScrollView style={estilos.flexible} contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
          <View style={estilos.montos}>
            <View style={estilos.flexible}>
              <Texto color={tema.color.apagado}>{pagos.length > 0 ? 'Falta cobrar' : 'Total'}</Texto>
              <Texto tipo="titular" tamano={56} numberOfLines={1} adjustsFontSizeToFit>
                {formatearSoles(falta)}
              </Texto>
            </View>
            {pagos.length > 0 ? (
              <Texto color={tema.color.apagado}>
                {formatearSoles(sumarPagos(pagos))} de {formatearSoles(total)}
              </Texto>
            ) : null}
          </View>

          {pagos.map((p, i) => (
            <View key={i} style={estilos.pagado}>
              <Texto tipo="fuerte" style={estilos.flexible}>
                {NOMBRE_MEDIO[p.medio]} {formatearSoles(p.monto_centimos)}
              </Texto>
              <BotonIcono
                icono="cerrar"
                etiqueta={`Quitar pago de ${NOMBRE_MEDIO[p.medio]}`}
                onPress={() => setPagos(pagos.filter((_, j) => j !== i))}
              />
            </View>
          ))}

          <Seleccion
            fila
            opciones={medios.map((m) => ({ valor: m.medio, texto: NOMBRE_MEDIO[m.medio] }))}
            valor={medio}
            onElegir={limpiarMedio}
          />

          {efectivo ? (
            <>
              <View style={estilos.billetes}>
                {BILLETES.map((b) => (
                  <Boton
                    key={b}
                    variante="secundario"
                    texto={`S/ ${b / 100}`}
                    onPress={() => {
                      setRecibido(recibido + b);
                      setError(null);
                    }}
                    style={estilos.billete}
                  />
                ))}
                <Boton
                  variante="secundario"
                  texto="Exacto"
                  onPress={() => {
                    setRecibido(falta);
                    setError(null);
                  }}
                  style={estilos.billete}
                />
              </View>
              <View style={estilos.recibido}>
                <Texto tamano={18} style={estilos.flexible}>
                  Recibido <Texto tipo="fuerte" tamano={18}>{formatearSoles(recibido)}</Texto>
                </Texto>
                <Boton variante="texto" texto="Borrar" onPress={() => setRecibido(0)} />
              </View>
              <View style={estilos.vuelto} accessible accessibilityLiveRegion="polite">
                <Texto tipo="fuerte" tamano={20}>
                  {recibido >= falta ? 'Vuelto' : 'Falta'}
                </Texto>
                <Texto tipo="titular" tamano={56} numberOfLines={1} adjustsFontSizeToFit style={estilos.montoVuelto}>
                  {formatearSoles(Math.abs(recibido - falta))}
                </Texto>
              </View>
            </>
          ) : (
            <>
              {medio === 'tarjeta' ? (
                <Texto tamano={18}>Cobre en el POS del banco. Cuando salga aprobado, anote el número de operación.</Texto>
              ) : qr ? (
                <View style={estilos.qr}>
                  <CodigoQr contenido={qr} tamano={190} />
                  <Texto tipo="media" style={estilos.centro}>
                    Muestre el QR y confirme que el pago llegó. Una captura no es prueba.
                  </Texto>
                </View>
              ) : (
                <Aviso titulo={`El negocio no tiene QR de ${NOMBRE_MEDIO[medio]}`} lineas={['Se carga desde el ERP.']} />
              )}
              <Campo
                etiqueta="Monto"
                value={montoTexto ?? formatearSoles(falta).replace(/S\/ |,/g, '')}
                onChangeText={(t) => {
                  setMontoTexto(t);
                  setError(null);
                }}
                inputMode="decimal"
                selectTextOnFocus
              />
              <Campo
                etiqueta="Número de operación"
                value={operacion}
                onChangeText={(t) => {
                  setOperacion(t.replace(/[^A-Za-z0-9-]/g, '').slice(0, 20));
                  setError(null);
                }}
                autoCorrect={false}
                inputMode="numeric"
              />
            </>
          )}
        </ScrollView>

        <View style={[estilos.pie, tableta && estilos.pieTableta]}>
          {bloqueo === 'red' ? (
            <Aviso icono="sinInternet" titulo="Sin conexión" lineas={['No cobre todavía. El pedido está guardado.']} />
          ) : null}
          {bloqueo === 'caja' ? (
            <Aviso
              icono="caja"
              titulo="La caja está cerrada"
              accion={{ texto: 'Abrir caja', onPress: () => router.push('/caja') }}
            />
          ) : null}
          {error ? (
            <Texto tipo="media" color={tema.color.marca} accessibilityLiveRegion="polite">
              {error}
            </Texto>
          ) : null}
          <Boton
            grande
            texto={
              pago && !completa
                ? `Agregar ${formatearSoles(pago.monto_centimos)}`
                : efectivo
                  ? 'Confirmar pago'
                  : TEXTO_CONFIRMAR[medio]
            }
            onPress={confirmar}
            deshabilitado={bloqueo !== null}
          />
        </View>
      </View>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  flexible: { flex: 1 },
  centro: { textAlign: 'center' },
  columnas: { flex: 1 },
  enFila: { flexDirection: 'row' },
  cuerpo: { padding: 16, paddingTop: 0, gap: 14 },
  montos: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  pagado: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    borderRadius: tema.radio.medio,
    backgroundColor: tema.color.controlSuave,
  },
  billetes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  billete: { flexGrow: 1, flexBasis: '30%', paddingHorizontal: 8 },
  recibido: { flexDirection: 'row', alignItems: 'center' },
  vuelto: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  montoVuelto: { flexShrink: 1 },
  qr: { alignItems: 'center', gap: 10 },
  pie: { padding: 16, gap: 12, backgroundColor: tema.color.superficie, borderTopWidth: 1, borderTopColor: tema.color.borde },
  pieTableta: { width: 380, borderTopWidth: 0, borderLeftWidth: 1, borderLeftColor: tema.color.borde, justifyContent: 'flex-end' },
});
