import * as Crypto from 'expo-crypto';
import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';

import { useCaja, useConfiguracion } from '@/api/consultas';
import type { Medio, PagoNuevo } from '@/api/esquemas';
import { aItems, totalProvisional } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { crearIntento } from '@/features/cobro/cobrar';
import { NOMBRE_MEDIO, faltaPagar, pagoConOperacion, pagoEfectivo, sugerirEfectivo, sumarPagos } from '@/features/cobro/pagos';
import { useCobro } from '@/features/cobro/useCobro';
import { NOMBRE_COMPROBANTE, aComprobante, errorComprobante } from '@/features/comprobante/comprobante';
import { useSesion } from '@/features/sesion/useSesion';
import { formatearSoles, leerMonto, type Centimos } from '@/lib/dinero';
import { ANCHO_TABLETA, crearEstilos, tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { BotonIcono } from '@/ui/BotonIcono';
import { Campo } from '@/ui/Campo';
import { CodigoQr } from '@/ui/CodigoQr';
import { Pantalla } from '@/ui/Pantalla';
import { Seleccion } from '@/ui/Seleccion';
import { Texto } from '@/ui/Texto';
import { useTostadaSi } from '@/ui/tostadas';

const TEXTO_CONFIRMAR: Record<Exclude<Medio, 'efectivo'>, string> = {
  tarjeta: 'Pago aprobado',
  yape: 'El Yape llegó',
  plin: 'El Plin llegó',
};

/** Como se escribe en un campo: sin "S/" ni comas. */
const enTexto = (monto: Centimos) => formatearSoles(monto).replace(/S\/ |,/g, '');

export default function Cobro() {
  const tableta = useWindowDimensions().width >= ANCHO_TABLETA;
  const pedido = usePedido();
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
  const [montoTexto, setMontoTexto] = useState<string | null>(null);
  const [operacion, setOperacion] = useState('');
  const [error, setError] = useState<string | null>(null);
  /** Se bloquea al primer toque, antes de que React vuelva a dibujar. */
  const enviado = useRef(false);

  const total = totalProvisional(pedido.lineas);
  const bloqueo = !enLinea ? 'red' : caja.data && !caja.data.abierta ? 'caja' : null;
  // Sin conexión avisa la app entera; aquí solo falta la caja.
  useTostadaSi(
    'caja',
    bloqueo === 'caja' ? { tipo: 'aviso', icono: 'caja', titulo: 'La caja está cerrada', detalle: 'Ábrala para poder cobrar.' } : null,
  );

  if (pedido.lineas.length === 0) return <Redirect href="/" />;
  if (errorComprobante(comprobante, total)) return <Redirect href="/comprobante" />;

  const falta = faltaPagar(total, pagos);
  const efectivo = medio === 'efectivo';
  const recibido = leerMonto(recibidoTexto) ?? 0;
  const monto = montoTexto === null ? falta : leerMonto(montoTexto);
  const pago = efectivo ? pagoEfectivo(recibido, falta) : pagoConOperacion(medio, monto, operacion, falta);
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
    if (enviado.current) return;
    if (!pago) {
      if (efectivo) setError('Elija o escriba cuánto recibió.');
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

  const { qr = null, qr_url: qrUrl = null } = medios.find((m) => m.medio === medio) ?? {};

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
                <Boton variante="secundario" texto="Exacto" onPress={() => recibir(enTexto(falta))} style={estilos.billete} />
                {sugerirEfectivo(falta).map((b) => (
                  <Boton key={b} variante="secundario" texto={`S/ ${b / 100}`} onPress={() => recibir(enTexto(b))} style={estilos.billete} />
                ))}
              </View>
              <Campo etiqueta="Recibido" value={recibidoTexto} onChangeText={recibir} inputMode="decimal" selectTextOnFocus />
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
              ) : qr || qrUrl ? (
                <View style={estilos.qr}>
                  {qrUrl ? (
                    <Image source={qrUrl} style={estilos.imagenQr} contentFit="contain" accessibilityLabel={`QR de ${NOMBRE_MEDIO[medio]}`} />
                  ) : qr ? (
                    <CodigoQr contenido={qr} tamano={190} />
                  ) : null}
                  <Texto tipo="media" style={estilos.centro}>
                    Muestre el QR y confirme que el pago llegó. Una captura no es prueba.
                  </Texto>
                </View>
              ) : (
                <Aviso titulo={`El negocio no tiene QR de ${NOMBRE_MEDIO[medio]}`} lineas={['Se carga en el sistema, en App móvil.']} />
              )}
              <Campo
                etiqueta="Monto"
                value={montoTexto ?? enTexto(falta)}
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
                : efectivo
                  ? 'Confirmar pago'
                  : TEXTO_CONFIRMAR[medio]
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
  vuelto: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  montoVuelto: { flexShrink: 1 },
  qr: { alignItems: 'center', gap: 10 },
  imagenQr: { width: 260, height: 260 },
  pie: { padding: 16, gap: 12, backgroundColor: tema.color.superficie, borderTopWidth: 1, borderTopColor: tema.color.borde },
  pieTableta: { width: 380, borderTopWidth: 0, borderLeftWidth: 1, borderLeftColor: tema.color.borde, justifyContent: 'flex-end' },
}));
