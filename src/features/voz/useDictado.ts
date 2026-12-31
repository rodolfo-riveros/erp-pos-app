import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useState } from 'react';

const MENSAJES: Record<string, string> = {
  'not-allowed': 'Falta el permiso de micrófono. Puede escribir el pedido.',
  'service-not-allowed': 'Este equipo no tiene servicio de voz. Puede escribir el pedido.',
  'language-not-supported': 'El servicio de voz no tiene español de Perú. Puede escribir el pedido.',
  network: 'El dictado necesita internet. Puede escribir el pedido.',
  'no-speech': 'No se escuchó nada. Toque el micrófono y hable cerca.',
  'speech-timeout': 'No se escuchó nada. Toque el micrófono y hable cerca.',
};

/** Reconocimiento de voz del equipo. `alTerminar` recibe el texto final, nunca el audio. */
export function useDictado(frases: string[], alTerminar: (texto: string) => void) {
  const [oyendo, setOyendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);

  useSpeechRecognitionEvent('start', () => setOyendo(true));
  useSpeechRecognitionEvent('end', () => setOyendo(false));
  useSpeechRecognitionEvent('result', (e) => {
    const dicho = e.results[0]?.transcript ?? '';
    setTexto(dicho);
    if (e.isFinal && dicho) alTerminar(dicho);
  });
  useSpeechRecognitionEvent('error', (e) => {
    setOyendo(false);
    if (e.error !== 'aborted') setError(MENSAJES[e.error] ?? 'No se pudo escuchar. Pruebe de nuevo o escriba el pedido.');
  });

  const empezar = useCallback(async () => {
    setError(null);
    setTexto('');
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setError(MENSAJES['service-not-allowed']!);
        return;
      }
      const permiso = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permiso.granted) {
        setError(MENSAJES['not-allowed']!);
        return;
      }
      ExpoSpeechRecognitionModule.start({
        lang: 'es-PE',
        interimResults: true,
        maxAlternatives: 1,
        continuous: false,
        contextualStrings: frases,
      });
    } catch {
      setError('No se pudo usar el micrófono. Puede escribir el pedido.');
    }
  }, [frases]);

  const detener = useCallback(() => ExpoSpeechRecognitionModule.stop(), []);
  const cancelar = useCallback(() => ExpoSpeechRecognitionModule.abort(), []);
  return { oyendo, texto, error, empezar, detener, cancelar };
}
