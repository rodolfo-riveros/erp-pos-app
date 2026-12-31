import { QueryClient } from '@tanstack/react-query';

import { ErrorRed } from '@/api/errores';

export const clienteConsultas = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Solo se reintenta la falta de red; un error del servidor se muestra de una vez.
      retry: (veces, error) => error instanceof ErrorRed && veces < 1,
      retryDelay: 800,
      // La app detecta el corte por sus propias peticiones.
      networkMode: 'always',
    },
  },
});
