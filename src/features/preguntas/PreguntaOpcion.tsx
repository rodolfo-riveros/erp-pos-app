import type { GrupoOpciones } from '@/api/esquemas';
import { formatearSoles } from '@/lib/dinero';
import { BotonOpcion } from '@/ui/BotonOpcion';

import { MarcoPregunta } from './Pregunta';

export function PreguntaOpcion({ grupo, onElegir }: { grupo: GrupoOpciones; onElegir: (opcionId: string) => void }) {
  return (
    <MarcoPregunta titulo={grupo.pregunta}>
      {grupo.opciones.map((o) => (
        <BotonOpcion
          key={o.id}
          texto={o.nombre}
          detalle={
            [o.descripcion, o.recargo_centimos > 0 ? `+ ${formatearSoles(o.recargo_centimos)}` : null].filter(Boolean).join(', ') || null
          }
          fotoUrl={o.foto_url}
          ilustracion={o.ilustracion}
          onPress={() => onElegir(o.id)}
        />
      ))}
    </MarcoPregunta>
  );
}
