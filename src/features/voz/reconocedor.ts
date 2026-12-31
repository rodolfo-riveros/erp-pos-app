import { isRunningInExpoGo } from 'expo';
import type * as Voz from 'expo-speech-recognition';

/** Null en Expo Go, que no trae el módulo de voz: allí el pedido se dicta escribiéndolo. */
// eslint-disable-next-line @typescript-eslint/no-require-imports -- un import fijo cierra la app en Expo Go
const modulo: typeof Voz | null = isRunningInExpoGo() ? null : (require('expo-speech-recognition') as typeof Voz);

export const reconocedor = modulo?.ExpoSpeechRecognitionModule ?? null;
export const useEventoVoz: typeof Voz.useSpeechRecognitionEvent = modulo?.useSpeechRecognitionEvent ?? (() => {});
