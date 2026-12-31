import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ErrorRed, mensajeDeError } from '@/api/errores';
import { anularVenta, leerAutorizadores } from '@/api/servicios';
import { EstadoSunat } from '@/features/impresion/EstadoSunat';
import { VistaTicket } from '@/features/impresion/VistaTicket';
import { compartirComprobante } from '@/features/impresion/compartirComprobante';
import { componerTicket } from '@/features/impresion/ticket';
import { LARGO_PIN } from '@/features/sesion/pin';
import { useImpresion } from '@/features/impresion/useImpresion';
import { crearEstilos, tema } from '@/tema/tema';
import { Boton } from '@/ui/Boton';
import { Campo } from '@/ui/Campo';
import { Pantalla } from '@/ui/Pantalla';
import { Seleccion } from '@/ui/Seleccion';
import { Texto } from '@/ui/Texto';
import { tostada, useTostadaSi } from '@/ui/tostadas';

/** Sin respuesta no se sabe si se anuló: repetir es seguro, el ERP no la anula dos veces. */
const errorAlAnular = (e: unknown) =>
  e instanceof ErrorRed ? 'No llegó la respuesta. Toque otra vez Anular venta: no se anulará dos veces.' : mensajeDeError(e);

/** Comprobante de una venta ya cobrada: ver, reimprimir, enviar o anular con autorización. */
export default function VentaPantalla() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const consultas = useQueryClient();
  const reciente = useImpresion((s) => s.recientes.find((r) => r.venta.id === id));
  const ajustes = useImpresion((s) => s.ajustes);
  const estado = useImpresion((s) => s.estado);
  const imprimir = useImpresion((s) => s.imprimir);
  const actualizarVenta = useImpresion((s) => s.actualizarVenta);
  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [pin, setPin] = useState('');
  const [elegido, setElegido] = useState<string | null>(null);

  const autorizadores = useQuery({ queryKey: ['autorizadores'], queryFn: leerAutorizadores, enabled: anulando });
  const personas = autorizadores.data?.personas ?? [];
  const autoriza = elegido ?? (personas.length === 1 ? personas[0]!.id : null);

  const anular = useMutation({
    mutationFn: () => anularVenta(id, autoriza ?? '', pin, motivo.trim()),
    onSuccess: (venta) => {
      actualizarVenta(venta);
      setAnulando(false);
      tostada({ tipo: 'exito', titulo: 'Venta anulada' });
      void consultas.invalidateQueries({ queryKey: ['caja'] });
    },
    onError: (e) => {
      if (e instanceof ErrorRed) return;
      setPin('');
    },
  });

  useTostadaSi('autorizadores', autorizadores.isError ? { tipo: 'error', titulo: mensajeDeError(autorizadores.error) } : null);

  if (!reciente) return <Redirect href="/" />;
  const { documento, venta, impreso } = reciente;
  const papel = ajustes?.papel ?? 80;
  const anulada = venta.estado === 'anulada';

  const mandar = async () => {
    try {
      await imprimir(id);
      const titulo = ajustes?.conexion === 'pantalla' ? 'Impresión de prueba: no se usó papel' : 'Enviado a la ticketera';
      tostada({ id: 'imprimir', tipo: 'exito', icono: 'impresora', titulo });
    } catch (e) {
      const detalle = e instanceof Error ? e.message : undefined;
      tostada({ id: 'imprimir', tipo: 'error', icono: 'impresora', titulo: 'No se pudo imprimir', detalle });
    }
  };

  return (
    <Pantalla angosta titulo={`Pedido ${documento.numero_pedido}`} onAtras={() => router.back()}>
      <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
        {anulada ? (
          <Texto tipo="fuerte" tamano={20} color={tema.color.error}>
            Venta anulada
          </Texto>
        ) : null}
        <EstadoSunat estado={venta.comprobante.estado} />
        <VistaTicket ticket={componerTicket(documento, papel, impreso)} papel={papel} />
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
        <Boton variante="secundario" icono="chat" texto="Enviar por WhatsApp" onPress={() => void compartirComprobante(documento, anulada)} />

        {anulada ? null : anulando ? (
          <View style={estilos.anular}>
            <Campo etiqueta="Motivo de la anulación" value={motivo} onChangeText={setMotivo} maxLength={120} />
            {autorizadores.isSuccess && personas.length === 0 ? (
              <Texto color={tema.color.aviso}>
                Nadie puede autorizar todavía. El dueño o un administrador debe poner su PIN en el sistema, en Mi cuenta.
              </Texto>
            ) : null}
            {personas.length > 0 ? <Texto tipo="media">¿Quién autoriza?</Texto> : null}
            <Seleccion fila opciones={personas.map((p) => ({ valor: p.id, texto: p.nombre }))} valor={autoriza} onElegir={setElegido} />
            <Campo
              etiqueta="PIN de administrador"
              value={pin}
              onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, LARGO_PIN))}
              inputMode="numeric"
              secureTextEntry
              error={anular.isError ? errorAlAnular(anular.error) : null}
            />
            <Boton
              texto="Anular venta"
              onPress={() => anular.mutate()}
              deshabilitado={!autoriza || motivo.trim().length < 3 || pin.length < LARGO_PIN}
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

const estilos = crearEstilos(() => ({
  cuerpo: { padding: 16, gap: 14 },
  anular: { gap: 12, padding: 16, borderRadius: tema.radio.medio, backgroundColor: tema.color.superficie, borderWidth: 1, borderColor: tema.color.borde },
}));
