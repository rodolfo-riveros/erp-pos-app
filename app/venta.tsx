import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { mensajeDeError } from '@/api/errores';
import { anularVenta } from '@/api/servicios';
import { EstadoSunat } from '@/features/impresion/EstadoSunat';
import { VistaTicket } from '@/features/impresion/VistaTicket';
import { enviarWhatsapp } from '@/features/impresion/enviarWhatsapp';
import { componerTicket } from '@/features/impresion/ticket';
import { useImpresion } from '@/features/impresion/useImpresion';
import { tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { Pantalla } from '@/ui/Pantalla';

/** Comprobante de una venta ya cobrada: ver, reimprimir, enviar o anular con autorización. */
export default function VentaPantalla() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const consultas = useQueryClient();
  const reciente = useImpresion((s) => s.recientes.find((r) => r.venta.id === id));
  const ajustes = useImpresion((s) => s.ajustes);
  const estado = useImpresion((s) => s.estado);
  const imprimir = useImpresion((s) => s.imprimir);
  const actualizarVenta = useImpresion((s) => s.actualizarVenta);
  const [aviso, setAviso] = useState<string | null>(null);
  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [pin, setPin] = useState('');

  const anular = useMutation({
    mutationFn: () => anularVenta(id, pin, motivo.trim()),
    onSuccess: (venta) => {
      actualizarVenta(venta);
      setAnulando(false);
      void consultas.invalidateQueries({ queryKey: ['caja'] });
    },
    onError: () => setPin(''),
  });

  if (!reciente) return <Redirect href="/" />;
  const { documento, venta, impreso } = reciente;
  const papel = ajustes?.papel ?? 80;
  const anulada = venta.estado === 'anulada';

  const mandar = async () => {
    setAviso(null);
    try {
      await imprimir(id);
      setAviso(ajustes?.conexion === 'pantalla' ? 'Impresión de prueba: no se usó papel.' : 'Enviado a la ticketera.');
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'No se pudo imprimir.');
    }
  };

  return (
    <Pantalla angosta titulo={`Pedido ${documento.numero_pedido}`} onAtras={() => router.back()}>
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        {anulada ? <Aviso titulo="Venta anulada" /> : null}
        <EstadoSunat estado={venta.comprobante.estado} />
        <VistaTicket ticket={componerTicket(documento, papel, impreso)} papel={papel} />
        {aviso ? <Aviso icono="impresora" titulo={aviso} /> : null}
        {ajustes ? (
          <Boton
            grande
            icono="impresora"
            texto={impreso ? 'Reimprimir copia' : 'Imprimir'}
            onPress={() => void mandar()}
            cargando={estado === 'imprimiendo'}
          />
        ) : (
          <Boton grande icono="impresora" texto="Configurar impresora" onPress={() => router.push('/impresora')} />
        )}
        <Boton variante="secundario" icono="chat" texto="Enviar por WhatsApp" onPress={() => void enviarWhatsapp(documento)} />

        {anulada ? null : anulando ? (
          <View style={estilos.anular}>
            <Campo etiqueta="Motivo de la anulación" value={motivo} onChangeText={setMotivo} maxLength={120} />
            <Campo
              etiqueta="PIN de administrador"
              value={pin}
              onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              secureTextEntry
              error={anular.isError ? mensajeDeError(anular.error) : null}
            />
            <Boton
              texto="Anular venta"
              onPress={() => anular.mutate()}
              deshabilitado={motivo.trim().length < 3 || pin.length < 4}
              cargando={anular.isPending}
            />
            <Boton variante="texto" texto="No anular" onPress={() => setAnulando(false)} />
          </View>
        ) : (
          <Boton variante="texto" texto="Anular venta" onPress={() => setAnulando(true)} />
        )}
      </ScrollView>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { padding: 16, gap: 14 },
  anular: { gap: 12, padding: 16, borderRadius: tema.radio.medio, backgroundColor: tema.color.superficie, borderWidth: 1, borderColor: tema.color.borde },
});
