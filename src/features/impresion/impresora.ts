import ThermalPrinter from 'react-native-thermal-printer-driver';

import { aEscPos } from './escpos';
import type { AnchoPapel, LineaTicket } from './ticket';

export type AjustesImpresora = {
  /** «pantalla» muestra el ticket sin ticketera: para probar y capacitar. */
  conexion: 'pantalla' | 'red' | 'bluetooth';
  /** IP (con puerto opcional) o dirección Bluetooth. */
  direccion: string;
  nombre: string;
  papel: AnchoPapel;
};

/** Única puerta a la ticketera: cambiar de librería o marca solo toca este archivo. */
export interface Impresora {
  conectar(): Promise<void>;
  imprimir(ticket: LineaTicket[]): Promise<void>;
  estado(): Promise<'lista' | 'sin_conexion' | 'error'>;
}

const PUERTO = '9100';
const ESPERA_MS = 8_000;

/** "192.168.1.50" → "lan:192.168.1.50:9100". Null si no es una dirección de red válida. */
export function direccionRed(texto: string): string | null {
  const m = /^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?$/.exec(texto.trim());
  if (!m || m[1]!.split('.').some((n) => Number(n) > 255) || Number(m[2] ?? PUERTO) > 65535) return null;
  return `lan:${m[1]}:${m[2] ?? PUERTO}`;
}

/** El driver busca y devuelve la dirección sola, pero para conectar exige el tipo de enlace delante. */
export function direccionBluetooth({ address, deviceType }: { address: string; deviceType: string }): string {
  return /^(bt|ble):/.test(address) ? address : `${deviceType === 'ble' ? 'ble' : 'bt'}:${address}`;
}

class ImpresoraTermica implements Impresora {
  constructor(private readonly direccion: string) {}

  async conectar(): Promise<void> {
    await ThermalPrinter.connect(this.direccion, { timeout: ESPERA_MS });
  }

  async imprimir(ticket: LineaTicket[]): Promise<void> {
    try {
      await this.conectar();
      const r = await ThermalPrinter.printRaw(this.direccion, aEscPos(ticket), { timeout: ESPERA_MS });
      if (!r.success) throw new Error('La ticketera no confirmó la impresión.');
    } finally {
      // Se libera siempre: otra caja puede usar la misma ticketera.
      await ThermalPrinter.disconnect(this.direccion).catch(() => {});
    }
  }

  async estado(): Promise<'lista' | 'sin_conexion' | 'error'> {
    try {
      await this.conectar();
      await ThermalPrinter.disconnect(this.direccion);
      return 'lista';
    } catch {
      return 'sin_conexion';
    }
  }
}

const enPantalla: Impresora = {
  conectar: async () => {},
  imprimir: async () => {},
  estado: async () => 'lista',
};

export function crearImpresora(a: AjustesImpresora): Impresora {
  if (a.conexion === 'pantalla') return enPantalla;
  if (a.conexion === 'bluetooth') return new ImpresoraTermica(a.direccion);
  const red = direccionRed(a.direccion);
  if (!red) throw new Error('La dirección de la ticketera no es válida.');
  return new ImpresoraTermica(red);
}
