import { memo, useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { trazoQr } from '@/lib/qr';

export const CodigoQr = memo(function CodigoQr({ contenido, tamano }: { contenido: string; tamano: number }) {
  const { lado, trazo } = useMemo(() => trazoQr(contenido), [contenido]);
  return (
    <Svg width={tamano} height={tamano} viewBox={`0 0 ${lado} ${lado}`}>
      <Rect width={lado} height={lado} fill="#fff" />
      <Path d={trazo} fill="#000" />
    </Svg>
  );
});
