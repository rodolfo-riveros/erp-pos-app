import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { tema } from '@/tema/tema';
import { Texto } from '@/ui/Texto';

/** Marco común: una pregunta grande arriba y las respuestas debajo. */
export function MarcoPregunta({ titulo, ayuda, children, pie }: { titulo: string; ayuda?: string | null; children: ReactNode; pie?: ReactNode }) {
  return (
    <ScrollView contentContainerStyle={estilos.cuerpo} keyboardShouldPersistTaps="handled">
      <Texto tipo="titular" tamano={48} accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Texto>
      {ayuda ? (
        <Texto tamano={18} color={tema.color.apagado}>
          {ayuda}
        </Texto>
      ) : null}
      <View style={estilos.respuestas}>{children}</View>
      {pie}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  cuerpo: { flexGrow: 1, padding: 20, paddingTop: 8, gap: 16 },
  titulo: { marginBottom: 8 },
  respuestas: { flex: 1, gap: 14 },
});
