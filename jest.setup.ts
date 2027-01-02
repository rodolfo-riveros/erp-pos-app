// Las pruebas usan siempre el servidor simulado, diga lo que diga .env.
process.env.EXPO_PUBLIC_API_MODO = 'simulado';
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-secure-store', () => {
  const datos = new Map<string, string>();
  return {
    getItemAsync: async (k: string) => datos.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void datos.set(k, v),
    deleteItemAsync: async (k: string) => void datos.delete(k),
  };
});
jest.mock('react-native-thermal-printer-driver', () => ({
  __esModule: true,
  default: {
    connect: jest.fn(async () => {}),
    disconnect: jest.fn(async () => {}),
    printRaw: jest.fn(async () => ({ success: true })),
    scan: jest.fn(async () => ({ paired: [], found: [] })),
  },
}));
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn(async () => ({ uri: 'file:///cache/Print/x.pdf', numberOfPages: 1 })) }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...partes: (string | { uri: string })[]) {
      this.uri = partes.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    async move(destino: File) {
      this.uri = destino.uri;
    }
  }
  return { File, Paths: { cache: { uri: 'file:///cache' } } };
});
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('expo-speech-recognition', () => ({
  useSpeechRecognitionEvent: () => {},
  ExpoSpeechRecognitionModule: { isRecognitionAvailable: () => false, abort: () => {}, stop: () => {}, start: () => {} },
}));
// jest-expo simula Expo Go; las pruebas cubren la app instalada, que sí trae ticketera y dictado.
jest.mock('expo/src/environment/ExpoGo', () => ({ isRunningInExpoGo: () => false, getExpoGoProjectConfig: () => null }));

jest.mock('expo-camera', () => ({
  CameraView: 'CameraView',
  useCameraPermissions: jest.fn(() => [{ granted: true, canAskAgain: true }, jest.fn()]),
}));
