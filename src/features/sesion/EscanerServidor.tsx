import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Linking, Modal, View } from 'react-native';

import { direccionDeQr } from '@/api/direccion';
import { crearEstilos, tema } from '@/tema/tema';
import { Boton } from '@/ui/Boton';
import { Cargando, Pantalla } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';

type Props = { onLeer: (direccion: string) => void; onCerrar: () => void };

/** Lee el QR que el ERP muestra en Equipos. */
export function EscanerServidor({ onLeer, onCerrar }: Props) {
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [ajeno, setAjeno] = useState(false);
  const pedido = useRef(false);
  /** La cámara avisa varias veces del mismo código. */
  const leido = useRef(false);

  useEffect(() => {
    if (!permiso || permiso.granted || !permiso.canAskAgain || pedido.current) return;
    pedido.current = true;
    void pedirPermiso();
  }, [permiso, pedirPermiso]);

  const leer = (texto: string) => {
    if (leido.current) return;
    const direccion = direccionDeQr(texto);
    if (!direccion) return setAjeno(true);
    leido.current = true;
    onLeer(direccion);
  };

  return (
    <Modal animationType="slide" onRequestClose={onCerrar}>
      <Pantalla titulo="Escanear QR" onAtras={onCerrar}>
        {!permiso ? (
          <Cargando texto="Abriendo la cámara…" />
        ) : permiso.granted ? (
          <View style={estilos.cuerpo}>
            <CameraView
              testID="camara"
              style={estilos.camara}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => leer(data)}
            />
            <Texto
              tipo="media"
              tamano={18}
              color={ajeno ? tema.color.error : tema.color.tinta}
              style={estilos.centro}
              accessibilityLiveRegion="polite">
              {ajeno ? 'Ese QR no sirve. Use el que sale en el sistema, en Equipos.' : 'Apunte al QR del sistema, en Equipos.'}
            </Texto>
          </View>
        ) : (
          <View style={estilos.cuerpo}>
            <Texto tamano={18}>La app necesita la cámara para leer el QR.</Texto>
            <Boton
              texto={permiso.canAskAgain ? 'Permitir cámara' : 'Abrir ajustes'}
              onPress={() => void (permiso.canAskAgain ? pedirPermiso() : Linking.openSettings())}
            />
          </View>
        )}
      </Pantalla>
    </Modal>
  );
}

const estilos = crearEstilos(() => ({
  cuerpo: { flex: 1, padding: 16, gap: 16 },
  camara: { flex: 1, borderRadius: tema.radio.grande, overflow: 'hidden' },
  centro: { textAlign: 'center' },
}));
