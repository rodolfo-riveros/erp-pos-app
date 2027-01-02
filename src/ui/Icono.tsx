import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

import { tema } from '@/tema/tema';

const TRAZOS = {
  atras: 'M15 5l-7 7 7 7',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  listo: 'M5 13l4.5 4.5L19 7',
  cerrar: 'M6 6l12 12M18 6L6 18',
  buscar: 'M5 11a6 6 0 1 0 12 0a6 6 0 1 0-12 0M16 16l4 4',
  impresora: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
  internet: 'M3 9.5a13 13 0 0 1 18 0M6.5 13a8 8 0 0 1 11 0M10 16.5a3 3 0 0 1 4 0M12 20h.01',
  sinInternet: 'M3 3l18 18M3 9.5a13 13 0 0 1 5-3M12 5.8a13 13 0 0 1 9 3.7M6.5 13a8 8 0 0 1 4-2.2M10 16.5a3 3 0 0 1 4 0M12 20h.01',
  caja: 'M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  persona: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20a7.5 7.5 0 0 1 15 0',
  nota: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  aviso: 'M12 4L2.5 20h19zM12 10v4M12 17h.01',
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  ventas: 'M5 20V11M12 20V4M19 20v-6M3 20h18',
  ajustes: 'M4 7h9M17 7h3M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 17h3M11 17h9M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  microfono: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  detener: 'M7 7h10v10H7z',
  cambiar: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  chat: 'M4 20l1.5-4A8 8 0 1 1 9 19z',
  borrar: 'M20 6H9l-6 6 6 6h11zM12.5 9.5l5 5M17.5 9.5l-5 5',
} as const;

export type NombreIcono = keyof typeof TRAZOS;

/** Decorativo: el texto o la etiqueta accesible va en el control que lo contiene. */
export const Icono = memo(function Icono({
  nombre,
  tamano = 24,
  color = tema.color.tinta,
}: {
  nombre: NombreIcono;
  tamano?: number;
  color?: string;
}) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" fill="none">
      <Path d={TRAZOS[nombre]} stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});
