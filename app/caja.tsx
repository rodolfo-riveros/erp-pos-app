import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useCaja } from '@/api/consultas';
import { mensajeDeError } from '@/api/errores';
import type { Cierre } from '@/api/esquemas';
import { abrirCaja, cerrarCaja } from '@/api/servicios';
import { NOMBRE_MEDIO } from '@/features/cobro/pagos';
import { NOMBRE_COMPROBANTE } from '@/features/comprobante/comprobante';
import { useSesion } from '@/features/sesion/useSesion';
import { formatearSoles, leerMonto } from '@/lib/dinero';
import { fechaHoraLima } from '@/lib/fechas';
import { crearEstilos, tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { Cargando, Pantalla } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';

function Fila({ nombre, valor, fuerte }: { nombre: string; valor: string; fuerte?: boolean }) {
  return (
    <View style={estilos.fila}>
      <Texto tipo={fuerte ? 'fuerte' : 'normal'} tamano={17} style={estilos.flexible}>
        {nombre}
      </Texto>
      <Texto tipo="fuerte" tamano={17}>
        {valor}
      </Texto>
    </View>
  );
}

export default function CajaPantalla() {
  const consultas = useQueryClient();
  const puede = useSesion((s) => s.sesion?.persona.puede_cobrar ?? false);
  const caja = useCaja();
  const [texto, setTexto] = useState('');
  const [cierre, setCierre] = useState<Cierre | null>(null);
  const monto = leerMonto(texto);

  const abrir = useMutation({
    mutationFn: abrirCaja,
    onSuccess: (c) => {
      consultas.setQueryData(['caja'], c);
      setTexto('');
      setCierre(null);
    },
  });
  const cerrar = useMutation({
    mutationFn: cerrarCaja,
    onSuccess: (c) => {
      setCierre(c);
      setTexto('');
      return consultas.invalidateQueries({ queryKey: ['caja'] });
    },
  });

  const turno = caja.data?.turno;
  const campo = (etiqueta: string, error: unknown) => (
    <Campo
      etiqueta={etiqueta}
      placeholder="0.00"
      value={texto}
      onChangeText={setTexto}
      inputMode="decimal"
      error={texto && monto === null ? 'Escriba un monto, por ejemplo 100.50' : error ? mensajeDeError(error) : null}
      style={estilos.monto}
    />
  );

  return (
    <Pantalla angosta titulo="Caja" onAtras={() => router.back()}>
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        {cierre ? (
          <View style={estilos.tarjeta}>
            <Texto tipo="titular" tamano={28}>
              Caja cerrada
            </Texto>
            <Fila nombre="Efectivo esperado" valor={formatearSoles(cierre.esperado_centimos)} />
            <Fila nombre="Efectivo contado" valor={formatearSoles(cierre.contado_centimos)} />
            <Fila
              fuerte
              nombre={cierre.diferencia_centimos === 0 ? 'Cuadra' : cierre.diferencia_centimos < 0 ? 'Falta' : 'Sobra'}
              valor={formatearSoles(Math.abs(cierre.diferencia_centimos))}
            />
          </View>
        ) : null}

        {!caja.data ? (
          caja.isError ? (
            <Aviso titulo={mensajeDeError(caja.error)} accion={{ texto: 'Reintentar', onPress: () => void caja.refetch() }} />
          ) : (
            <Cargando texto="Consultando la caja" />
          )
        ) : !puede ? (
          <Aviso titulo={caja.data.abierta ? 'La caja está abierta' : 'La caja está cerrada'} lineas={['Su usuario no puede abrirla ni cerrarla.']} />
        ) : turno ? (
          <>
            <View style={estilos.tarjeta}>
              <Texto color={tema.color.apagado}>Abierta el {fechaHoraLima(turno.abierta_en)}</Texto>
              <Fila nombre="Monto inicial" valor={formatearSoles(turno.monto_inicial_centimos)} />
              {turno.ventas_por_medio.map((v) => (
                <Fila key={v.medio} nombre={NOMBRE_MEDIO[v.medio]} valor={formatearSoles(v.total_centimos)} />
              ))}
              <Fila fuerte nombre="Efectivo que debe haber" valor={formatearSoles(turno.efectivo_esperado_centimos)} />
            </View>
            <View style={estilos.tarjeta}>
              <Texto tipo="fuerte" tamano={18}>
                Comprobantes del turno
              </Texto>
              {turno.ventas_por_comprobante.length === 0 ? (
                <Texto color={tema.color.apagado}>Todavía no hay ventas en este turno.</Texto>
              ) : (
                turno.ventas_por_comprobante.map((v) => (
                  <Fila key={v.tipo} nombre={`${v.cantidad} x ${NOMBRE_COMPROBANTE[v.tipo]}`} valor={formatearSoles(v.total_centimos)} />
                ))
              )}
            </View>
            {campo('Efectivo contado para cerrar', cerrar.error)}
            <Boton
              grande
              texto="Cerrar caja"
              onPress={() => monto !== null && cerrar.mutate(monto)}
              deshabilitado={monto === null}
              cargando={cerrar.isPending}
            />
          </>
        ) : (
          <>
            {campo('Monto inicial en efectivo', abrir.error)}
            <Boton
              grande
              texto="Abrir caja"
              onPress={() => monto !== null && abrir.mutate(monto)}
              deshabilitado={monto === null}
              cargando={abrir.isPending}
            />
          </>
        )}
      </ScrollView>
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
  flexible: { flex: 1 },
  cuerpo: { padding: 16, gap: 16, flexGrow: 1 },
  tarjeta: { gap: 8, padding: 16, borderRadius: tema.radio.grande, borderWidth: 1, borderColor: tema.color.borde, backgroundColor: tema.color.superficie },
  fila: { flexDirection: 'row', gap: 12, minHeight: 30, alignItems: 'center' },
  monto: { fontSize: 28, minHeight: 72 },
}));
