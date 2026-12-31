export type Peticion = {
  metodo: 'GET' | 'POST';
  url: string;
  cabeceras: Record<string, string>;
  cuerpo?: string;
};

export type Respuesta = { estado: number; etag: string | null; cuerpo: unknown };

/** Lo único que cambia entre el servidor simulado y el real. */
export type Transporte = (peticion: Peticion) => Promise<Respuesta>;

const ESPERA_MAXIMA_MS = 10_000;

export const transporteReal: Transporte = async ({ metodo, url, cabeceras, cuerpo }) => {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MAXIMA_MS);
  try {
    const r = await fetch(url, { method: metodo, headers: cabeceras, body: cuerpo, signal: control.signal });
    const texto = await r.text();
    let json: unknown = null;
    try {
      json = texto ? JSON.parse(texto) : null;
    } catch {
      // Una página de error en HTML se trata como cuerpo desconocido; la valida el cliente.
    }
    return { estado: r.status, etag: r.headers.get('etag'), cuerpo: json };
  } finally {
    clearTimeout(reloj);
  }
};
