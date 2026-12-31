import type { Venta } from '@/api/esquemas';
import { tema } from '@/tema/tema';
import { Icono, type NombreIcono } from '@/ui/Icono';
import { Texto } from '@/ui/Texto';
import { StyleSheet, View } from 'react-native';

const TEXTO: Record<Venta['comprobante']['estado'], [NombreIcono, string]> = {
  no_aplica: ['listo', 'SUNAT no aplica'],
  pendiente: ['internet', 'Enviando a SUNAT'],
  aceptado: ['listo', 'Aceptado por SUNAT'],
  observado: ['aviso', 'SUNAT lo aceptó con observaciones. Avise al administrador.'],
  rechazado: ['aviso', 'SUNAT lo rechazó. Avise al administrador.'],
};

export function EstadoSunat({ estado }: { estado: Venta['comprobante']['estado'] }) {
  const [icono, texto] = TEXTO[estado];
  return <LineaEstado icono={icono} texto={texto} />;
}

export function LineaEstado({ icono, texto }: { icono: NombreIcono; texto: string }) {
  const alerta = icono === 'aviso';
  return (
    <View style={estilos.fila} accessible accessibilityLiveRegion="polite">
      <Icono nombre={icono} tamano={22} color={alerta ? tema.color.aviso : tema.color.tinta} />
      <Texto tipo="media" color={alerta ? tema.color.aviso : tema.color.tinta} style={estilos.texto}>
        {texto}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  texto: { flexShrink: 1 },
});
