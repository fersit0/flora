// La hoja de una categoría: sube al tocar uno de sus bloques. Arriba, su nombre, los días en que
// toca, el detalle del bloque que tocó y su línea ("lunes grabo, miércoles edito"), que en su
// semana se toca para cambiarla; adentro, sus pendientes, su lista de contenidos o sus ideas.

import { conColor } from '../componentes/conColor'
import { Contenidos } from '../componentes/Contenidos'
import { HojaQueSube } from '../componentes/HojaQueSube'
import { Ideas } from '../componentes/Ideas'
import { Pendientes } from '../componentes/Pendientes'
import { ResumenEditable } from '../componentes/ResumenEditable'
import { useEspacio } from '../componentes/useEspacio'
import type { Guardado } from '../datos/guardado'
import { diasDeCategoria, type Categoria, type Semana, type TipoHoja } from '../logic/semana'

interface Props {
  semana: Semana
  categoria: Categoria
  /** Qué hoja es: solo pendientes, pendientes y contenidos, o ideas */
  tipo: TipoHoja
  /** El detalle del bloque que se tocó (por ejemplo "diseño de campañas") */
  detalle?: string
  guardado: Guardado
  /** Guarda su línea; sin esto (en la semana de ejemplo) la línea solo se lee */
  onResumen?: (texto: string) => void
  onCerrada: () => void
}

export function Hoja({ semana, categoria, tipo, detalle, guardado, onResumen, onCerrada }: Props) {
  const [datos, cambiar] = useEspacio(guardado, categoria.id)
  const dias = diasDeCategoria(semana, categoria.id)
  // Lo que lleva escrito en el campo, aparte en su semana y en la de ejemplo
  const borrador = `${guardado.nombre}:${categoria.id}`

  return (
    <HojaQueSube
      titulo={
        <>
          {categoria.emoji && <span className="hoja-emoji">{categoria.emoji}</span>}
          {categoria.nombre}
        </>
      }
      junto={dias.length > 0 && <span {...conColor(categoria.color, 'pastilla')}>{dias.join(' · ')}</span>}
      debajo={
        <>
          {detalle && <p className="hoja-detalle">{detalle}</p>}
          {onResumen ? (
            <ResumenEditable texto={categoria.resumen} onCambiar={onResumen} />
          ) : (
            categoria.resumen && <p className="hoja-resumen">{categoria.resumen}</p>
          )}
        </>
      }
      onCerrada={onCerrada}
    >
      {() =>
        datos &&
        (tipo === 'ideas' ? (
          <Ideas datos={datos} cambiar={cambiar} borrador={borrador} />
        ) : (
          <>
            <Pendientes datos={datos} cambiar={cambiar} nombre={categoria.nombre} borrador={borrador} />
            {tipo === 'cliente' && <Contenidos datos={datos} cambiar={cambiar} />}
          </>
        ))
      }
    </HojaQueSube>
  )
}
