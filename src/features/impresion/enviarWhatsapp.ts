import { Linking } from 'react-native';

import type { DocumentoImpresion } from '@/api/esquemas';
import { tostada } from '@/ui/tostadas';

/** Abre WhatsApp con el enlace al PDF. El cajero elige a quién y lo envía. */
export async function enviarWhatsapp(d: DocumentoImpresion): Promise<void> {
  if (!d.pdf_url) {
    tostada({ tipo: 'aviso', titulo: 'PDF no disponible', detalle: 'El ERP todavía no entregó el PDF de este comprobante.' });
    return;
  }
  const texto = `${d.negocio.nombre_comercial}: ${d.comprobante.titulo} ${d.comprobante.serie_numero}\n${d.pdf_url}`;
  try {
    await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(texto)}`);
  } catch {
    tostada({ tipo: 'error', titulo: 'No se pudo abrir WhatsApp', detalle: 'Revise que esté instalado en este equipo.' });
  }
}
