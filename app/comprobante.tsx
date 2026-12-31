import { useMutation } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useConfiguracion } from '@/api/consultas';
import { mensajeDeError } from '@/api/errores';
import { consultarCliente } from '@/api/servicios';
import { totalProvisional } from '@/features/carrito/carrito';
import { usePedido } from '@/features/carrito/usePedido';
import { useCobro } from '@/features/cobro/useCobro';
import {
  AVISO_NOTA_VENTA,
  LIMITE_BOLETA_SIN_DOCUMENTO,
  NOMBRE_COMPROBANTE,
  errorComprobante,
} from '@/features/comprobante/comprobante';
import { formatearSoles } from '@/lib/dinero';
import { dniValido, rucValido } from '@/lib/documentos';
import { tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { Pantalla } from '@/ui/Pantalla';
import { Seleccion } from '@/ui/Seleccion';
import { Texto } from '@/ui/Texto';

export default function Comprobante() {
  const lineas = usePedido((s) => s.lineas);
  const total = totalProvisional(lineas);
  const datos = useCobro((s) => s.comprobante);
  const elegir = useCobro((s) => s.elegir);
  const configurados = useConfiguracion().data?.comprobantes;
  const activos = configurados ?? ['boleta', 'factura'];
  const [mostrarError, setMostrarError] = useState(false);

  const consulta = useMutation({
    mutationFn: ({ tipo, numero }: { tipo: 'dni' | 'ruc'; numero: string }) => consultarCliente(tipo, numero),
    onSuccess: (c) => {
      // Si mientras tanto cambió el número, este nombre ya no corresponde.
      if (useCobro.getState().comprobante.numero === c.numero) elegir({ nombre: c.nombre, direccion: c.direccion ?? '' });
    },
  });
  const { mutate: consultar, reset } = consulta;

  const esFactura = datos.tipo === 'factura';
  const largo = esFactura ? 11 : 8;
  const completo = esFactura ? rucValido(datos.numero) : datos.tipo === 'boleta' && dniValido(datos.numero);

  // El negocio puede no tener boletas activas todavía: se parte del primero que sí emite.
  const primero = configurados && !configurados.includes(datos.tipo) ? configurados[0] : undefined;
  useEffect(() => {
    if (primero) elegir({ tipo: primero, numero: '', nombre: '', direccion: '' });
  }, [primero, elegir]);

  useEffect(() => {
    reset();
    if (completo) consultar({ tipo: esFactura ? 'ruc' : 'dni', numero: datos.numero });
  }, [completo, esFactura, datos.numero, consultar, reset]);

  if (lineas.length === 0) return <Redirect href="/" />;

  const error = errorComprobante(datos, total);
  const documentoObligatorio = total > LIMITE_BOLETA_SIN_DOCUMENTO;
  const detalles = {
    boleta: documentoObligatorio ? 'Pide DNI: el total pasa de S/ 700.00' : 'DNI opcional',
    factura: 'Pide RUC',
    nota_venta: 'Documento interno',
  };

  const seguir = () => {
    if (error) setMostrarError(true);
    else router.push('/cobro');
  };

  return (
    <Pantalla angosta titulo="Comprobante" contexto={formatearSoles(total)} onAtras={() => router.back()}>
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        <Seleccion
          opciones={activos.map((t) => ({ valor: t, texto: NOMBRE_COMPROBANTE[t], detalle: detalles[t] }))}
          valor={datos.tipo}
          onElegir={(tipo) => {
            setMostrarError(false);
            elegir({ tipo, numero: '', nombre: '', direccion: '' });
          }}
        />

        {datos.tipo === 'nota_venta' ? (
          <Aviso titulo={AVISO_NOTA_VENTA} />
        ) : (
          <View style={estilos.campos}>
            <Campo
              etiqueta={esFactura ? 'RUC del cliente' : documentoObligatorio ? 'DNI del cliente' : 'DNI del cliente (opcional)'}
              value={datos.numero}
              onChangeText={(t) => elegir({ numero: t.replace(/\D/g, '').slice(0, largo), nombre: '', direccion: '' })}
              inputMode="numeric"
              maxLength={largo}
              error={datos.numero.length === largo && !completo ? error : mostrarError ? error : null}
              style={estilos.numero}
            />
            {completo ? (
              <>
                {consulta.isPending ? <Texto color={tema.color.apagado}>Buscando los datos</Texto> : null}
                {consulta.isError ? (
                  <Texto color={tema.color.aviso} tipo="media">
                    {mensajeDeError(consulta.error)} Puede escribir los datos a mano.
                  </Texto>
                ) : null}
                <Campo
                  etiqueta={esFactura ? 'Razón social' : 'Nombre'}
                  value={datos.nombre}
                  onChangeText={(nombre) => elegir({ nombre })}
                  maxLength={120}
                />
                {esFactura ? (
                  <Campo
                    etiqueta="Dirección"
                    value={datos.direccion}
                    onChangeText={(direccion) => elegir({ direccion })}
                    maxLength={160}
                  />
                ) : null}
              </>
            ) : null}
          </View>
        )}
      </ScrollView>
      <View style={estilos.pie}>
        <Boton grande texto="Ir a cobrar" onPress={seguir} />
      </View>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { padding: 16, gap: 18 },
  campos: { gap: 14 },
  numero: { fontSize: 26, minHeight: 68 },
  pie: { padding: 16 },
});
