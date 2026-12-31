const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/** RUC de 11 dígitos con dígito verificador correcto (módulo 11). */
export function rucValido(ruc: string): boolean {
  if (!/^\d{11}$/.test(ruc)) return false;
  const suma = PESOS.reduce((s, peso, i) => s + peso * Number(ruc[i]), 0);
  return (11 - (suma % 11)) % 10 === Number(ruc[10]);
}

export const dniValido = (dni: string): boolean => /^\d{8}$/.test(dni);
