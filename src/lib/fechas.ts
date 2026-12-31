/** Fecha de calendario en Lima ("2027-01-01"). Perú es UTC-5 todo el año, sin horario de verano. */
export function fechaEnLima(instante: Date): string {
  return new Date(instante.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export type TasaVigente = { tasa_pb: number; desde: string; hasta: string | null };

/** Elige la tasa por fecha de Lima. Devuelve null si el servidor no envió ninguna que aplique. */
export function tasaEnFecha(tasas: readonly TasaVigente[], instante: Date): TasaVigente | null {
  const hoy = fechaEnLima(instante);
  return tasas.find((t) => t.desde <= hoy && (t.hasta === null || hoy <= t.hasta)) ?? null;
}

/** "30/12/2026 17:05", siempre en hora de Lima. */
export function fechaHoraLima(iso: string): string {
  const t = new Date(new Date(iso).getTime() - 5 * 60 * 60 * 1000).toISOString();
  return `${t.slice(8, 10)}/${t.slice(5, 7)}/${t.slice(0, 4)} ${t.slice(11, 16)}`;
}
