import { Image } from 'expo-image';

import { origenFoto } from '@/api/simulado/fotos';
import { tema } from '@/tema/tema';

/** Logo del negocio, cargado desde el ERP. El nombre va siempre al lado, por eso no se anuncia. */
export function Logo({ url, tamano = 48 }: { url: string; tamano?: number }) {
  return (
    <Image
      source={origenFoto(url)}
      style={{ width: tamano, height: tamano, borderRadius: tema.radio.chico, backgroundColor: tema.color.superficie }}
      contentFit="contain"
      accessible={false}
    />
  );
}
