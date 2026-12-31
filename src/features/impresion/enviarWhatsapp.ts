import { Alert, Linking } from 'react-native';

import type { DocumentoImpresion } from '@/api/esquemas';

/** Abre WhatsApp con el enlace al PDF. El cajero elige a quién y lo envía. */
export async function enviarWhatsapp(d: DocumentoImpresion): Promise<void> {
  if (!d.pdf_url) {
    Alert.alert('PDF no disponible', 'El ERP todavía no entregó el PDF de este comprobante.');
    return;
  }
  const texto = `${d.negocio.nombre_comercial}: ${d.comprobante.titulo} ${d.comprobante.serie_numero}\n${d.pdf_url}`;
  try {
    await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(texto)}`);
  } catch {
    Alert.alert('No se pudo abrir WhatsApp', 'Revise que esté instalado en este equipo.');
  }
}
