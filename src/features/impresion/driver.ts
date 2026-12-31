import { isRunningInExpoGo } from 'expo';
import type Driver from 'react-native-thermal-printer-driver';

/** Null en Expo Go, que no trae el módulo de la ticketera: allí el ticket solo se ve en pantalla. */
export const driver: typeof Driver | null = isRunningInExpoGo()
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports -- un import fijo cierra la app en Expo Go
    (require('react-native-thermal-printer-driver') as { default: typeof Driver }).default;
