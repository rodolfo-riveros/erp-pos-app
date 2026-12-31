/** Todo monto se guarda en céntimos, como entero. Nunca en decimales. */
export type Centimos = number;

export function esCentimos(valor: number): boolean {
  return Number.isSafeInteger(valor) && valor >= 0;
}

function exigirCentimos(valor: number): void {
  if (!esCentimos(valor)) throw new Error(`Monto inválido: ${valor}. Use céntimos enteros.`);
}

/** 5000 → "S/ 50.00"; 123456 → "S/ 1,234.56". Trabaja solo con enteros. */
export function formatearSoles(centimos: Centimos): string {
  exigirCentimos(centimos);
  const soles = Math.floor(centimos / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `S/ ${soles}.${(centimos % 100).toString().padStart(2, '0')}`;
}

/**
 * Separa un total que YA incluye IGV en base e impuesto.
 * La tasa va en puntos básicos (10.5% = 1050) para no usar decimales.
 * El impuesto es la diferencia, así base + impuesto siempre da el total exacto.
 */
export function desglosarIgv(total: Centimos, tasaPb: number): { base: Centimos; impuesto: Centimos } {
  exigirCentimos(total);
  if (!Number.isInteger(tasaPb) || tasaPb < 0) throw new Error(`Tasa inválida: ${tasaPb}`);
  const divisor = 10000 + tasaPb;
  // Redondeo al céntimo más cercano, con aritmética entera.
  const base = Math.floor((2 * total * 10000 + divisor) / (2 * divisor));
  return { base, impuesto: total - base };
}

/** 1050 → "10.5%"; 1800 → "18%". */
export function formatearTasa(tasaPb: number): string {
  return `${tasaPb / 100}%`;
}

/** "12.5" o "12,50" → 1250. Null si no es un monto válido. Lee el texto sin pasar por decimales. */
export function leerMonto(texto: string): Centimos | null {
  const m = /^(\d{1,7})(?:[.,](\d{0,2}))?$/.exec(texto.trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}
