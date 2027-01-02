import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { useConfiguracion } from '@/api/consultas';
import { mensajeDeError } from '@/api/errores';
import { consultarCliente } from '@/api/servicios';
import { useCobro } from '@/features/cobro/useCobro';
import { dniValido, rucValido } from '@/lib/documentos';
import { tema } from '@/tema/tema';
import { Campo } from '@/ui/Campo';
import { Seleccion } from '@/ui/Seleccion';
import { Texto } from '@/ui/Texto';

import { NOMBRE_COMPROBANTE, ORDEN_COMPROBANTES, errorComprobante } from './comprobante';

/** Boleta, factura o nota de venta, con los datos del cliente que pide cada una. */
export function ElegirComprobante({ mostrarError }: { mostrarError: boolean }) {
  const datos = useCobro((s) => s.comprobante);
  const elegir = useCobro((s) => s.elegir);
  const configurados = useConfiguracion().data?.comprobantes;
  const activos = ORDEN_COMPROBANTES.filter((t) => configurados?.includes(t) ?? true);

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

  // El negocio puede tener apagada la nota de venta: se parte del primero que sí emite.
  const primero = activos.includes(datos.tipo) ? undefined : activos[0];
  useEffect(() => {
    if (primero) elegir({ tipo: primero, numero: '', nombre: '', direccion: '' });
  }, [primero, elegir]);

  useEffect(() => {
    reset();
    if (completo) consultar({ tipo: esFactura ? 'ruc' : 'dni', numero: datos.numero });
  }, [completo, esFactura, datos.numero, consultar, reset]);

  const error = errorComprobante(datos);

  return (
    <View style={estilos.grupo}>
      <Seleccion
        fila
        opciones={activos.map((t) => ({ valor: t, texto: NOMBRE_COMPROBANTE[t], ancha: t === 'nota_venta' }))}
        valor={datos.tipo}
        onElegir={(tipo) => {
          // Tocar el que ya está marcado no borra lo escrito.
          if (tipo !== datos.tipo) elegir({ tipo, numero: '', nombre: '', direccion: '' });
        }}
      />

      {datos.tipo === 'nota_venta' ? null : (
        <>
          <Campo
            etiqueta={esFactura ? 'RUC del cliente' : 'DNI del cliente'}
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
                etiqueta={esFactura ? 'Razón social' : 'Apellidos y nombres'}
                value={datos.nombre}
                // En varias líneas: un nombre largo debe leerse completo.
                multiline
                onChangeText={(nombre) => elegir({ nombre: nombre.replace(/\n/g, ' ') })}
                maxLength={120}
                style={estilos.nombre}
              />
              {esFactura ? (
                <Campo
                  etiqueta="Dirección"
                  value={datos.direccion}
                  multiline
                  onChangeText={(direccion) => elegir({ direccion: direccion.replace(/\n/g, ' ') })}
                  maxLength={160}
                  style={estilos.nombre}
                />
              ) : null}
            </>
          ) : null}
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 14 },
  numero: { fontSize: 26, minHeight: 68 },
  nombre: { paddingVertical: 14 },
});
