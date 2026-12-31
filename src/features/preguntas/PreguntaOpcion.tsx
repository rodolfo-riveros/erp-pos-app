import { useState } from 'react';

import type { GrupoOpciones } from '@/api/esquemas';
import { formatearSoles } from '@/lib/dinero';
import { Boton } from '@/ui/Boton';
import { BotonOpcion } from '@/ui/BotonOpcion';

import { MarcoPregunta } from './Pregunta';

/**
 * Las opciones de un grupo. Si se elige una sola, al tocarla se avanza; si se pueden elegir
 * varias, se marcan y se continúa con el botón. Usar con `key={grupo.id}`.
 */
export function PreguntaOpcion({ grupo, onElegir }: { grupo: GrupoOpciones; onElegir: (opciones: string[]) => void }) {
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const varias = grupo.maximo > 1;

  const alternar = (id: string) => {
    if (marcadas.includes(id)) setMarcadas(marcadas.filter((m) => m !== id));
    else if (marcadas.length < grupo.maximo) setMarcadas([...marcadas, id]);
  };

  const pie =
    varias || grupo.minimo === 0 ? (
      <Boton
        grande
        variante={marcadas.length > 0 ? 'principal' : 'secundario'}
        texto={marcadas.length > 0 || grupo.minimo > 0 ? 'Continuar' : 'No, gracias'}
        onPress={() => onElegir(marcadas)}
        deshabilitado={marcadas.length < grupo.minimo}
      />
    ) : null;

  return (
    <MarcoPregunta titulo={grupo.pregunta} ayuda={varias ? `Puede elegir hasta ${grupo.maximo}.` : null} pie={pie}>
      {grupo.opciones.map((o) => (
        <BotonOpcion
          key={o.id}
          texto={o.nombre}
          detalle={
            [o.descripcion, o.recargo_centimos > 0 ? `+ ${formatearSoles(o.recargo_centimos)}` : null].filter(Boolean).join(', ') || null
          }
          fotoUrl={o.foto_url}
          ilustracion={o.ilustracion}
          marcada={varias ? marcadas.includes(o.id) : undefined}
          onPress={() => (varias ? alternar(o.id) : onElegir([o.id]))}
        />
      ))}
    </MarcoPregunta>
  );
}
