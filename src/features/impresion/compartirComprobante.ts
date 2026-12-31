import { File, Paths } from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';

import type { DocumentoImpresion } from '@/api/esquemas';
import { NOMBRE_COMPROBANTE } from '@/features/comprobante/comprobante';
import { tostada } from '@/ui/tostadas';

import { paginaTicket } from './paginaTicket';
import { componerTicket } from './ticket';

/** "Boleta B001-47.pdf": así lo ve el cliente en WhatsApp. */
export const nombreArchivo = ({ comprobante }: DocumentoImpresion): string =>
  `${NOMBRE_COMPROBANTE[comprobante.tipo]} ${comprobante.serie_numero}.pdf`.replace(/[^\p{L}\p{N} ._-]/gu, '-');

let ocupado = false;

/**
 * Arma el PDF del comprobante en el equipo y abre «Compartir» con el archivo adjunto. El cajero elige
 * WhatsApp y a quién. No necesita internet ni enlace: es el mismo ticket que se imprime.
 */
export async function compartirComprobante(d: DocumentoImpresion, anulada: boolean): Promise<void> {
  // El teléfono solo admite una ventana de compartir a la vez.
  if (ocupado) return;
  ocupado = true;
  try {
    const { uri } = await printToFileAsync(paginaTicket(componerTicket(d, 80, false), anulada));
    const archivo = new File(uri);
    await archivo.move(new File(Paths.cache, nombreArchivo(d)), { overwrite: true });
    await shareAsync(archivo.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Enviar comprobante' });
  } catch {
    tostada({ id: 'compartir', tipo: 'error', titulo: 'No se pudo compartir el comprobante', detalle: 'Intente de nuevo.' });
  } finally {
    ocupado = false;
  }
}
