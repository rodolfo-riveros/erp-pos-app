import type { ConfigContext, ExpoConfig } from 'expo/config';

// La marca vive solo en la configuración: cambiar EXPO_PUBLIC_APP_NAME basta para renombrar la app.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: process.env.EXPO_PUBLIC_APP_NAME || config.name || 'erp-pos-app',
  slug: config.slug ?? 'erp-pos-app',
});
