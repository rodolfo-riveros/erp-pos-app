const UNIDADES = ('cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis ' +
  'diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis ' +
  'veintisiete veintiocho veintinueve').split(' ');
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function enLetras(n: number): string {
  if (n < 30) return UNIDADES[n]!;
  if (n < 100) return DECENAS[Math.floor(n / 10)]! + (n % 10 ? ` y ${UNIDADES[n % 10]}` : '');
  if (n === 100) return 'cien';
  if (n < 1000) return CENTENAS[Math.floor(n / 100)]! + (n % 100 ? ` ${enLetras(n % 100)}` : '');
  if (n < 1_000_000) {
    const miles = Math.floor(n / 1000);
    const prefijo = miles === 1 ? 'mil' : `${enLetras(miles).replace(/uno$/, 'un').replace(/veintiun$/, 'veintiún')} mil`;
    return prefijo + (n % 1000 ? ` ${enLetras(n % 1000)}` : '');
  }
  return String(n);
}

/** 5900 → "cincuenta y nueve con 00/100 soles". */
export function montoEnLetras(centimos: number): string {
  return `${enLetras(Math.floor(centimos / 100))} con ${String(centimos % 100).padStart(2, '0')}/100 soles`;
}
