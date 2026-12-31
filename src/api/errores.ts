/** El servidor respondió con un error conocido. */
export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
    readonly intentosRestantes?: number,
    readonly locales?: { id: string; nombre: string }[],
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

/** No hubo respuesta: sin internet, servidor caído o demora excesiva. */
export class ErrorRed extends Error {
  constructor() {
    super('No hay conexión con el servidor.');
    this.name = 'ErrorRed';
  }
}

/** La respuesta llegó, pero no cumple el contrato de la sección 9. */
export class ErrorContrato extends Error {
  constructor(ruta: string, detalle: string) {
    super('El servidor respondió algo que la app no entiende.');
    this.name = 'ErrorContrato';
    if (__DEV__) console.warn(`Contrato incumplido en ${ruta}: ${detalle}`);
  }
}

export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorApi || error instanceof ErrorRed || error instanceof ErrorContrato) return error.message;
  return 'Algo salió mal. Intente de nuevo.';
}
