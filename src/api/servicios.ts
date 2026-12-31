import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import { obtener, obtenerConEtag, publicar } from './cliente';
import {
  esquemaAutorizadores,
  esquemaCaja,
  esquemaCarta,
  esquemaCierre,
  esquemaCliente,
  esquemaConfiguracion,
  esquemaCotizacion,
  esquemaImpresion,
  esquemaPersonal,
  esquemaRecibido,
  esquemaSesion,
  esquemaVenta,
  esquemaVinculacion,
  type Carta,
  type ItemPedido,
  type PagoNuevo,
  type TipoAtencion,
  type VentaNueva,
} from './esquemas';

export const vincularEquipo = (base: string, usuario: string, clave: string, localId: string | null) =>
  publicar(
    '/equipos/vincular',
    esquemaVinculacion,
    { usuario, clave, nombre_equipo: 'Android', ...(localId ? { local_id: localId } : {}) },
    { base, token: null },
  );

export const leerPersonal = (tokenEquipo: string) => obtener('/equipo/personal', esquemaPersonal, { token: tokenEquipo });
export const ingresarConPin = (personaId: string, pin: string, tokenEquipo: string) =>
  publicar('/sesion/pin', esquemaSesion, { persona_id: personaId, pin }, { token: tokenEquipo });

export const leerConfiguracion = () => obtener('/configuracion', esquemaConfiguracion);
export const leerCaja = () => obtener('/caja/actual', esquemaCaja);
/** El precio puede ser distinto para comer aquí y para llevar. */
export const cotizarVenta = (items: ItemPedido[], atencion: TipoAtencion = 'aqui') =>
  publicar('/ventas/cotizar', esquemaCotizacion, { tipo_atencion: atencion, items });

export const consultarCliente = (tipo: 'dni' | 'ruc', numero: string) =>
  obtener(`/clientes/consulta?tipo=${tipo}&numero=${numero}`, esquemaCliente);

export const crearVenta = (venta: VentaNueva, idempotencia: string) =>
  publicar('/ventas', esquemaVenta, venta, { idempotencia });
export const registrarPago = (ventaId: string, pago: PagoNuevo, idempotencia: string) =>
  publicar(`/ventas/${ventaId}/pagos`, esquemaVenta, pago, { idempotencia });
export const leerVenta = (id: string) => obtener(`/ventas/${id}`, esquemaVenta);
export const leerImpresion = (id: string) => obtener(`/ventas/${id}/impresion`, esquemaImpresion);
export const informarImpresion = (id: string, exito: boolean, copia: boolean) =>
  publicar(`/ventas/${id}/impresiones`, esquemaRecibido, { exito, copia });
export const leerAutorizadores = () => obtener('/autorizadores', esquemaAutorizadores);
export const anularVenta = (id: string, autorizaId: string, pin: string, motivo: string) =>
  publicar(`/ventas/${id}/anular`, esquemaVenta, { autoriza_id: autorizaId, pin, motivo });

export const abrirCaja = (monto: number) => publicar('/caja/abrir', esquemaCaja, { monto_inicial_centimos: monto });
export const cerrarCaja = (contado: number) => publicar('/caja/cerrar', esquemaCierre, { contado_centimos: contado });

/** Solo texto, nunca audio. */
export const enviarNoEntendido = (frases: string[]) => publicar('/voz/no-entendido', esquemaRecibido, { frases });

const CLAVE_CARTA = 'erp-pos/carta';
const esquemaCopia = z.object({ etag: z.string().nullable(), carta: esquemaCarta });

/** Última carta descargada, para seguir armando pedidos sin internet. */
export async function cartaGuardada(): Promise<{ etag: string | null; carta: Carta } | null> {
  try {
    const texto = await AsyncStorage.getItem(CLAVE_CARTA);
    const copia = esquemaCopia.safeParse(texto ? JSON.parse(texto) : null);
    return copia.success ? copia.data : null;
  } catch {
    return null;
  }
}

export async function borrarCartaGuardada(): Promise<void> {
  await AsyncStorage.removeItem(CLAVE_CARTA);
}

export async function leerCarta(): Promise<Carta> {
  const copia = await cartaGuardada();
  const nueva = await obtenerConEtag('/carta', esquemaCarta, copia?.etag ?? null);
  if (!nueva) {
    if (copia) return copia.carta;
    throw new Error('304 sin copia local');
  }
  await AsyncStorage.setItem(CLAVE_CARTA, JSON.stringify({ etag: nueva.etag, carta: nueva.datos }));
  return nueva.datos;
}
