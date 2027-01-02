import * as Crypto from 'expo-crypto';
import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';

import { useCaja, useConfiguracion } from '@/api/consultas';
import type { Medio, PagoNuevo } from '@/api/esquemas';
import { aItems, totalProvisional } from '@/features/carrito/carrito';
import { atencionDe, usePedido } from '@/features/carrito/usePedido';
import { crearIntento } from '@/features/cobro/cobrar';
import { NOMBRE_MEDIO, faltaPagar, pagoSinVuelto, pagoEfectivo, sugerirEfectivo } from '@/features/cobro/pagos';
import { useCobro } from '@/features/cobro/useCobro';
import { NOMBRE_COMPROBANTE, aComprobante, errorComprobante } from '@/features/comprobante/comprobante';
import { useNegocio } from '@/features/negocio/useNegocio';
import { useSesion } from '@/features/sesion/useSesion';
import { formatearSoles, leerMonto, type Centimos } from '@/lib/dinero';
import { ANCHO_TABLETA, crearEstilos, tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { BotonIcono } from '@/ui/BotonIcono';
import { Campo } from '@/ui/Campo';
import { CodigoQr } from '@/ui/CodigoQr';
import { Pantalla } from '@/ui/Pantalla';
import { Segmentos } from '@/ui/Segmentos';
import { Texto } from '@/ui/Texto';
import { useTostadaSi } from '@/ui/tostadas';

/** «Cobrar», «Agregar» y «Confirmar pago» quedan en el mismo lugar: un doble toque no debe registrar la venta. */
const ESPERA_MS = 500;
const BILLETES_A_LA_VISTA = 3;

/** Como se escribe en un campo: sin "S/" ni comas. */
const enTexto = (monto: Centimos) => formatearSoles(monto).replace(/S\/ |,/g, '');

export default function Cobro() {
  const tableta = useWindowDimensions().width >= ANCHO_TABLETA;
  const pedido = usePedido();
  const opciones = useNegocio((s) => s.opciones);
  const comprobante = useCobro((s) => s.comprobante);
  const empezar = useCobro((s) => s.empezar);
  const enLinea = useSesion((s) => s.enLinea);
  const caja = useCaja();
  const configuracion = useConfiguracion();
  const medios = configuracion.data?.medios_pago ?? [{ medio: 'efectivo' as const, qr: null, qr_url: null }];

  const [pagos, setPagos] = useState<PagoNuevo[]>([]);
  const [elegido, setMedio] = useState<Medio>('efectivo');
  // El negocio puede no aceptar efectivo, o quitar un medio mientras se cobra.
  const medio = medios.some((m) => m.medio === elegido) ? elegido : (medios[0]?.medio ?? 'efectivo');
  const [recibidoTexto, setRecibidoTexto] = useState('');
  /** null = paga todo lo que falta. */
  const [montoTexto, setMontoTexto] = useState<string | null>(null);
  const [operacion, setOperacion] = useState('');
  const [error, setError] = useState<string | null>(null);
  /** Se bloquea al primer toque, antes de que React vuelva a dibujar. */
  const enviado = useRef(false);
  const listo = useRef(false);
  useEffect(() => {
    const reloj = setTimeout(() => (listo.current = true), ESPERA_MS);
    return () => clearTimeout(reloj);
  }, [pagos]);

  const total = totalProvisional(pedido.lineas);
  const bloqueo = !enLinea ? 'red' : caja.data && !caja.data.abierta ? 'caja' : null;
  // Sin conexión avisa la app entera; aquí solo falta la caja.
  useTostadaSi(
    'caja',
    bloqueo === 'caja' ? { tipo: 'aviso', icono: 'caja', titulo: 'La caja está cerrada', detalle: 'Ábrala para poder cobrar.' } : null,
  );

  if (pedido.lineas.length === 0) return <Redirect href="/" />;
  if (errorComprobante(comprobante)) return <Redirect href="/resumen" />;

  const falta = faltaPagar(total, pagos);
  const efectivo = medio === 'efectivo';
  // Sin escribir nada, pagó el monto justo.
  const exacto = recibidoTexto.trim() === '';
  const recibido = exacto ? falta : (leerMonto(recibidoTexto) ?? 0);
  const monto = montoTexto === null ? falta : leerMonto(montoTexto);
  const pago = efectivo ? pagoEfectivo(recibido, falta) : pagoSinVuelto(medio, monto, opciones.pedir_operacion ? operacion : null, falta);
  const completa = pago !== null && pago.monto_centimos === falta;

  const limpiarMedio = (nuevo: Medio) => {
    setMedio(nuevo);
    setRecibidoTexto('');
    setMontoTexto(null);
    setOperacion('');
    setError(null);
  };

  const recibir = (texto: string) => {
    setRecibidoTexto(texto);
    setError(null);
  };

  const confirmar = () => {
    if (enviado.current || !listo.current) return;
    if (!pago) {
      if (efectivo) setError('Revise cuánto recibió.');
      else if (monto === null || monto <= 0 || monto > falta) setError(`Escriba un monto de hasta ${formatearSoles(falta)}.`);
      else setError('Anote el número de operación (mínimo 3 caracteres).');
      return;
    }
    const todos = [...pagos, pago];
    if (!completa) {
      listo.current = false;
      setPagos(todos);
      limpiarMedio(medio);
      return;
    }
    enviado.current = true;
    empezar(
      crearIntento(
        {
          tipo_atencion: atencionDe(pedido, opciones),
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

  const { qr = null, qr_url: qrUrl = null } = medios.find((m) => m.medio === medio) ?? {};

  return (
    <Pantalla titulo="Cobro" contexto={NOMBRE_COMPROBANTE[comprobante.tipo]} onAtras={() => router.back()}>
      <View style={[estilos.columnas, tableta && estilos.enFila]}>
        <ScrollView style={estilos.flexible} contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
          <View style={estilos.total}>
            <Texto color={tema.color.apagado}>
              {pagos.length > 0 ? `Falta cobrar, de ${formatearSoles(total)}` : 'Total'}
            </Texto>
            <Texto tipo="titular" tamano={68} numberOfLines={1} adjustsFontSizeToFit>
              {formatearSoles(falta)}
            </Texto>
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

          {medios.length > 1 ? (
            <Segmentos
              opciones={medios.map((m) => ({ valor: m.medio, texto: NOMBRE_MEDIO[m.medio] }))}
              valor={medio}
              onElegir={limpiarMedio}
            />
          ) : null}

          {efectivo ? (
            <>
              <View style={estilos.billetes}>
                {[
                  { texto: 'Exacto', valor: '' },
                  ...sugerirEfectivo(falta)
                    .slice(0, BILLETES_A_LA_VISTA)
                    .map((b) => ({ texto: `S/ ${b / 100}`, valor: enTexto(b) })),
                ].map((b) => (
                  <Boton
                    key={b.texto}
                    variante="secundario"
                    texto={b.texto}
                    onPress={() => recibir(b.valor)}
                    style={[estilos.billete, recibidoTexto === b.valor && estilos.elegido]}
                  />
                ))}
              </View>
              <Campo
                etiqueta="Recibido"
                placeholder="Otro monto"
                value={recibidoTexto}
                onChangeText={recibir}
                inputMode="decimal"
                selectTextOnFocus
              />
              {recibido !== falta ? (
                <View style={estilos.vuelto} accessible accessibilityLiveRegion="polite">
                  <Texto tipo="fuerte" tamano={20}>
                    {recibido > falta ? 'Vuelto' : 'Falta'}
                  </Texto>
                  <Texto tipo="titular" tamano={48} numberOfLines={1} adjustsFontSizeToFit style={estilos.montoVuelto}>
                    {formatearSoles(Math.abs(recibido - falta))}
                  </Texto>
                </View>
              ) : null}
            </>
          ) : (
            <>
              {medio === 'tarjeta' ? (
                <Texto color={tema.color.apagado} style={estilos.centro}>
                  Cobre en el POS y confirme cuando salga aprobado.
                </Texto>
              ) : qr || qrUrl ? (
                <View style={estilos.qr}>
                  {qrUrl ? (
                    <Image source={qrUrl} style={estilos.imagenQr} contentFit="contain" accessibilityLabel={`QR de ${NOMBRE_MEDIO[medio]}`} />
                  ) : qr ? (
                    <CodigoQr contenido={qr} tamano={190} />
                  ) : null}
                  <Texto color={tema.color.apagado} style={estilos.centro}>
                    Confirme en su celular que el pago llegó.
                  </Texto>
                </View>
              ) : (
                <Aviso titulo={`El negocio no tiene QR de ${NOMBRE_MEDIO[medio]}`} lineas={['Se carga en el sistema, en App móvil.']} />
              )}
              {opciones.pedir_operacion ? (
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
              ) : null}
              {montoTexto === null ? (
                <Boton variante="texto" texto="Pagar solo una parte" onPress={() => setMontoTexto('')} />
              ) : (
                <Campo
                  etiqueta="Monto de esta parte"
                  value={montoTexto}
                  onChangeText={(t) => {
                    setMontoTexto(t);
                    setError(null);
                  }}
                  inputMode="decimal"
                  autoFocus
                />
              )}
            </>
          )}
        </ScrollView>

        <View style={[estilos.pie, tableta && estilos.pieTableta]}>
          {bloqueo === 'red' ? <Texto color={tema.color.aviso}>Sin internet: no cobre todavía.</Texto> : null}
          {error ? (
            <Texto tipo="media" color={tema.color.error} accessibilityLiveRegion="polite">
              {error}
            </Texto>
          ) : null}
          <Boton
            grande
            texto={
              bloqueo === 'caja'
                ? 'Abrir caja'
                : pago && !completa
                  ? `Agregar ${formatearSoles(pago.monto_centimos)}`
                  : 'Confirmar pago'
            }
            onPress={bloqueo === 'caja' ? () => router.push('/caja') : confirmar}
            deshabilitado={bloqueo === 'red'}
          />
        </View>
      </View>
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
  flexible: { flex: 1 },
  centro: { textAlign: 'center' },
  columnas: { flex: 1 },
  enFila: { flexDirection: 'row' },
  cuerpo: { padding: 16, paddingTop: 0, gap: 18 },
  total: { alignItems: 'center', paddingVertical: 8 },
  pagado: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    borderRadius: tema.radio.medio,
    backgroundColor: tema.color.controlSuave,
  },
  billetes: { flexDirection: 'row', gap: 8 },
  billete: { flex: 1, paddingHorizontal: 4, borderWidth: 2 },
  elegido: { borderColor: tema.color.marca },
  vuelto: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: tema.radio.medio,
    backgroundColor: tema.color.controlSuave,
  },
  montoVuelto: { flexShrink: 1 },
  qr: { alignItems: 'center', gap: 10 },
  imagenQr: { width: 260, height: 260 },
  pie: { padding: 16, gap: 12, backgroundColor: tema.color.superficie, borderTopWidth: 1, borderTopColor: tema.color.borde },
  pieTableta: { width: 380, borderTopWidth: 0, borderLeftWidth: 1, borderLeftColor: tema.color.borde, justifyContent: 'flex-end' },
}));
