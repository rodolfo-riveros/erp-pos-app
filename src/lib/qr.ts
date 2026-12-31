import crearQr from 'qrcode-generator';

/** El QR como trazo SVG, con su margen blanco. `lado` es el tamaño del viewBox. */
export function trazoQr(contenido: string): { lado: number; trazo: string } {
  const qr = crearQr(0, 'M');
  qr.addData(contenido);
  qr.make();
  const n = qr.getModuleCount();
  let trazo = '';
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (qr.isDark(f, c)) trazo += `M${c + 2} ${f + 2}h1v1h-1z`;
  return { lado: n + 4, trazo };
}
