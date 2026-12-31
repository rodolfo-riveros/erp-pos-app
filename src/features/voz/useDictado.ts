import { useCallback, useState } from 'react';

import { reconocedor, useEventoVoz } from './reconocedor';

const MENSAJES: Record<string, string> = {
  'not-allowed': 'Falta el permiso de micrófono. Puede escribir el pedido.',
  'service-not-allowed': 'Este equipo no tiene servicio de voz. Puede escribir el pedido.',
  'language-not-supported': 'El servicio de voz no tiene español de Perú. Puede escribir el pedido.',
  network: 'El dictado necesita internet. Puede escribir el pedido.',
  'no-speech': 'No se escuchó nada. Toque el micrófono y hable cerca.',
  'speech-timeout': 'No se escuchó nada. Toque el micrófono y hable cerca.',
};

/** Reconocimiento de voz del equipo. `alTerminar` recibe las formas en que se pudo oír la frase, nunca el audio. */
export function useDictado(frases: string[], alTerminar: (textos: string[]) => void) {
  const [oyendo, setOyendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEventoVoz('start', () => setOyendo(true));
  useEventoVoz('end', () => setOyendo(false));
  useEventoVoz('result', (e) => {
    const dicho = e.results[0]?.transcript ?? '';
    setTexto(dicho);
    if (e.isFinal && dicho) alTerminar(e.results.map((r) => r.transcript).filter(Boolean));
  });
  useEventoVoz('error', (e) => {
    setOyendo(false);
    if (e.error !== 'aborted') setError(MENSAJES[e.error] ?? 'No se pudo escuchar. Pruebe de nuevo o escriba el pedido.');
  });

  const empezar = useCallback(async () => {
    setError(null);
    setTexto('');
    try {
      if (!reconocedor?.isRecognitionAvailable()) {
        setError(MENSAJES['service-not-allowed']!);
        return;
      }
      const permiso = await reconocedor.requestPermissionsAsync();
      if (!permiso.granted) {
        setError(MENSAJES['not-allowed']!);
        return;
      }
      reconocedor.start({
        lang: 'es-PE',
        interimResults: true,
        maxAlternatives: 5,
        continuous: false,
        contextualStrings: frases,
        // Deja pensar al cliente: una pausa corta no corta el pedido.
        androidIntentOptions: {
          EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 2500,
          EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 2500,
        },
      });
    } catch {
      setError('No se pudo usar el micrófono. Puede escribir el pedido.');
    }
  }, [frases]);

  const detener = useCallback(() => reconocedor?.stop(), []);
  const cancelar = useCallback(() => reconocedor?.abort(), []);
  return { oyendo, texto, error, empezar, detener, cancelar };
}
