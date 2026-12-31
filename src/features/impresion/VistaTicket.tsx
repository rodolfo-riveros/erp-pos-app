import { Platform, StyleSheet, Text, View } from 'react-native';

import { CodigoQr } from '@/ui/CodigoQr';

import { COLUMNAS, type AnchoPapel, type LineaTicket } from './ticket';

/** El mismo ticket que recibe la ticketera, letra por letra. */
export function VistaTicket({ ticket, papel }: { ticket: LineaTicket[]; papel: AnchoPapel }) {
  const letra = papel === 58 ? 14 : 10;
  return (
    <View style={estilos.papel} accessible accessibilityLabel="Vista del comprobante">
      {ticket.map((l, i) =>
        l.tipo === 'qr' ? (
          <View key={i} style={estilos.qr}>
            <CodigoQr contenido={l.contenido} tamano={130} />
          </View>
        ) : (
          <Text
            key={i}
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              estilos.linea,
              {
                fontSize: letra * l.escala,
                lineHeight: letra * l.escala * 1.3,
                // Un poco más que el ancho teórico: Android redondea cada letra hacia arriba.
                width: Math.ceil(letra * 0.62 * COLUMNAS[papel]) + 8,
                textAlign: l.centro ? 'center' : 'left',
                fontWeight: l.negrita ? '700' : '400',
              },
            ]}>
            {l.texto}
          </Text>
        ),
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  papel: { alignSelf: 'center', backgroundColor: '#fff', paddingVertical: 20, paddingHorizontal: 14, borderWidth: 1, borderColor: '#E7DFD5' },
  linea: { color: '#111', fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  qr: { alignItems: 'center', paddingVertical: 8 },
});
