import crearQr from 'qrcode-generator';
import { memo, useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

export const CodigoQr = memo(function CodigoQr({ contenido, tamano }: { contenido: string; tamano: number }) {
  const { lado, trazo } = useMemo(() => {
    const qr = crearQr(0, 'M');
    qr.addData(contenido);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (qr.isDark(f, c)) d += `M${c + 2} ${f + 2}h1v1h-1z`;
    return { lado: n + 4, trazo: d };
  }, [contenido]);
  return (
    <Svg width={tamano} height={tamano} viewBox={`0 0 ${lado} ${lado}`}>
      <Rect width={lado} height={lado} fill="#fff" />
      <Path d={trazo} fill="#000" />
    </Svg>
  );
});
