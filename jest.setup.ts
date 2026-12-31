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
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));
jest.mock('expo-speech-recognition', () => ({
  useSpeechRecognitionEvent: () => {},
  ExpoSpeechRecognitionModule: { isRecognitionAvailable: () => false, abort: () => {}, stop: () => {}, start: () => {} },
}));
