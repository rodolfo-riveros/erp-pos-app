import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { origenFoto } from '@/api/simulado/fotos';
import { MARCA_INICIAL, tema } from '@/tema/tema';

const { tinta } = tema.color;
const { marca, acento } = MARCA_INICIAL;

const pierna = `<g transform="rotate(38 50 50)"><rect x="45" y="58" width="10" height="30" rx="5" fill="#F1D9AE"/><circle cx="44" cy="89" r="6" fill="#F1D9AE"/><circle cx="56" cy="89" r="6" fill="#F1D9AE"/><path d="M50 6c18 0 26 16 24 31-2 15-13 28-24 28S28 52 26 37C24 22 32 6 50 6z" fill="#C8641B"/><path d="M66 20c5 14-2 32-13 42 11-3 20-14 21-26 1-6-2-13-8-16z" fill="#A34A12"/><path d="M36 28c2-7 7-11 13-12" fill="none" stroke="#F3AE5B" stroke-width="5" stroke-linecap="round"/></g>`;
const pecho = `<path d="M10 54c0-22 19-34 40-32 24 2 40 14 39 34-1 15-18 23-39 23S10 71 10 54z" fill="#A34A12"/><path d="M10 50c0-20 19-31 40-29 24 2 40 13 39 31-1 14-18 20-39 20S10 66 10 50z" fill="#D0701F"/><path d="M28 34l16 32M46 30l16 34M64 34l12 24" stroke="#8A3A0C" stroke-width="5" stroke-linecap="round"/>`;

/** Dibujos de respaldo: se usan solo mientras el ERP no tenga la foto del producto. */
const DIBUJOS: Record<string, string> = {
  pierna,
  pecho,
  medio: `<ellipse cx="50" cy="84" rx="44" ry="8" fill="#fff"/><g transform="translate(0 22) scale(.68)">${pecho}</g><g transform="translate(34 6) scale(.66)">${pierna}</g>`,
  pollo: `<ellipse cx="50" cy="80" rx="44" ry="8" fill="#fff"/><path d="M14 60C12 38 32 24 52 26c22 2 36 16 34 34-1 12-14 18-36 18S15 71 14 60z" fill="#C8641B"/><path d="M24 50c2-12 13-18 25-17" fill="none" stroke="#F3AE5B" stroke-width="5" stroke-linecap="round"/><path d="M80 58l12-12" stroke="#F1D9AE" stroke-width="6" stroke-linecap="round"/><circle cx="91" cy="42" r="4.5" fill="#FFF1DA"/><circle cx="96" cy="47" r="4.5" fill="#FFF1DA"/><path d="M54 64c3-15 18-20 27-12 6 6 3 16-6 20-9 3-18 2-21-8z" fill="#A34A12"/><path d="M24 60c4-8 16-10 22-3 4 5-1 12-9 12s-15-4-13-9z" fill="#A34A12"/>`,
  papas: `<g fill="#FFC84A"><rect x="27" y="20" width="9" height="40" rx="2"/><rect x="45" y="10" width="9" height="50" rx="2"/><rect x="64" y="22" width="9" height="40" rx="2"/></g><g fill="#EFA92A"><rect x="36" y="14" width="9" height="46" rx="2"/><rect x="55" y="17" width="9" height="44" rx="2"/></g><path d="M20 42c18 10 42 10 60 0l-8 48H28z" fill="${tinta}"/><path d="M25 66h50l-2 12H27z" fill="${marca}"/>`,
  cola: `<rect x="42" y="3" width="16" height="8" rx="2" fill="${marca}"/><path d="M43 12h14v13c0 6 11 11 11 23v42c0 4-3 6-6 6H38c-3 0-6-2-6-6V48c0-12 11-17 11-23z" fill="#4A1F12"/><rect x="32" y="52" width="36" height="20" fill="${marca}"/><path d="M38 44c1-5 4-8 7-11" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>`,
  dorada: `<rect x="42" y="3" width="16" height="8" rx="2" fill="${tinta}"/><path d="M43 12h14v13c0 6 11 11 11 23v42c0 4-3 6-6 6H38c-3 0-6-2-6-6V48c0-12 11-17 11-23z" fill="#F2BE1A"/><rect x="32" y="52" width="36" height="20" fill="${tinta}"/><path d="M38 44c1-5 4-8 7-11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  vaso: `<path d="M56 22l7-19" stroke="${marca}" stroke-width="5" stroke-linecap="round"/><path d="M26 28h48l-7 66H33z" fill="#6A1B4D"/><path d="M28.500 50h43l-2 18h-39z" fill="${acento}"/><rect x="21" y="19" width="58" height="10" rx="4" fill="#C9B9A8"/>`,
  ensalada: `<g fill="#6DB33F"><circle cx="28" cy="42" r="15"/><circle cx="50" cy="32" r="17"/><circle cx="72" cy="42" r="15"/></g><circle cx="40" cy="42" r="9" fill="#E5432D"/><circle cx="64" cy="37" r="8" fill="#E5432D"/><circle cx="53" cy="47" r="7" fill="#B8DE6B"/><path d="M8 50h84c0 22-18 38-42 38S8 72 8 50z" fill="${tinta}"/>`,
  generico: `<ellipse cx="50" cy="56" rx="42" ry="30" fill="#fff"/><ellipse cx="50" cy="55" rx="27" ry="18" fill="${acento}" fill-opacity=".45"/>`,
};

type Props = { fotoUrl: string | null; ilustracion: string | null; tamano: number };

/** Foto del ERP a todo el recuadro; si no hay, el dibujo centrado sobre el mismo fondo. */
export const FotoProducto = memo(function FotoProducto({ fotoUrl, ilustracion, tamano }: Props) {
  if (fotoUrl) {
    return <Image source={origenFoto(fotoUrl)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessible={false} />;
  }
  const dibujo = DIBUJOS[ilustracion ?? ''] ?? DIBUJOS.generico;
  return (
    <View style={estilos.centro} accessible={false}>
      <SvgXml xml={`<svg viewBox="0 0 100 100">${dibujo}</svg>`} width={tamano} height={tamano} />
    </View>
  );
});

const estilos = StyleSheet.create({ centro: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
