import type { ZodType } from 'zod';

import { ErrorApi, ErrorContrato, ErrorRed } from './errores';
import { esquemaError } from './esquemas';
import { transporteSimulado } from './simulado/servidor';
import { transporteReal, type Respuesta, type Transporte } from './transporte';

const modo = process.env.EXPO_PUBLIC_API_MODO ?? (__DEV__ ? 'simulado' : 'real');
/** Se cambia solo con esa variable. Sin ella, un APK instalado nunca vende con datos de prueba. */
export const esSimulado = modo !== 'real';
const transporte: Transporte = esSimulado ? transporteSimulado : transporteReal;

type Enlace = {
  base: () => string | null;
  token: () => string | null;
  /** 401 fuera del ingreso: la sesión de la persona ya no vale. */
  alExpirar: () => void;
  alCambiarConexion: (enLinea: boolean) => void;
};

let enlace: Enlace = { base: () => null, token: () => null, alExpirar: () => {}, alCambiarConexion: () => {} };
export function enlazarCliente(nuevo: Enlace): void {
  enlace = nuevo;
}

type Opciones = { cuerpo?: unknown; base?: string; token?: string | null; etag?: string | null; idempotencia?: string };

async function enviar(metodo: 'GET' | 'POST', ruta: string, opciones: Opciones): Promise<Respuesta> {
  const base = opciones.base ?? enlace.base();
  if (!base) throw new ErrorApi(0, 'sin_vincular', 'Este equipo no está vinculado.');
  const token = opciones.token === undefined ? enlace.token() : opciones.token;
  const cabeceras: Record<string, string> = { Accept: 'application/json' };
  if (opciones.cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  if (token) cabeceras.Authorization = `Bearer ${token}`;
  if (opciones.idempotencia) cabeceras['Idempotency-Key'] = opciones.idempotencia;
  if (opciones.etag) cabeceras['If-None-Match'] = opciones.etag;

  let r: Respuesta;
  try {
    r = await transporte({
      metodo,
      url: base + ruta,
      cabeceras,
      cuerpo: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
    });
  } catch {
    enlace.alCambiarConexion(false);
    throw new ErrorRed();
  }
  enlace.alCambiarConexion(true);

  if (r.estado >= 400) {
    // Solo expira si el token rechazado sigue siendo el vigente (no uno de la persona anterior).
    if (r.estado === 401 && opciones.token === undefined && token === enlace.token()) enlace.alExpirar();
    const e = esquemaError.safeParse(r.cuerpo);
    if (e.success) throw new ErrorApi(r.estado, e.data.codigo, e.data.mensaje, e.data.intentos_restantes, e.data.locales);
    throw new ErrorApi(r.estado, 'desconocido', 'El servidor no pudo atender el pedido. Intente de nuevo.');
  }
  return r;
}

function validar<T>(ruta: string, esquema: ZodType<T>, cuerpo: unknown): T {
  const v = esquema.safeParse(cuerpo);
  if (!v.success) throw new ErrorContrato(ruta, v.error.message);
  return v.data;
}

export async function obtener<T>(ruta: string, esquema: ZodType<T>, opciones: Opciones = {}): Promise<T> {
  return validar(ruta, esquema, (await enviar('GET', ruta, opciones)).cuerpo);
}

export async function publicar<T>(ruta: string, esquema: ZodType<T>, cuerpo: unknown, opciones: Opciones = {}): Promise<T> {
  return validar(ruta, esquema, (await enviar('POST', ruta, { ...opciones, cuerpo })).cuerpo);
}

/** Devuelve null si el servidor confirma (304) que la copia local sigue vigente. */
export async function obtenerConEtag<T>(
  ruta: string,
  esquema: ZodType<T>,
  etag: string | null,
): Promise<{ datos: T; etag: string | null } | null> {
  const r = await enviar('GET', ruta, { etag });
  if (r.estado === 304) return null;
  return { datos: validar(ruta, esquema, r.cuerpo), etag: r.etag };
}
