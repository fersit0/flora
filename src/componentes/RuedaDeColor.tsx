// La rueda: cualquier color que ella quiera, con el selector de colores del iPhone.
// Es la última muestra de "color": gajos con los colores de la paleta y, si ya escogió uno con la
// rueda, ese color en medio. Se abre desde el color que tiene la categoría, para ajustarlo de ahí.
// Cada color que toca se ve y se guarda al momento, como las muestras.

import type { CSSProperties } from 'react'
import { esColorLibre, MARFIL } from '../logic/colores'
import type { Color, ColorLibre } from '../logic/semana'

/** El #rrggbb de un color, para que la rueda empiece desde ahí (los escogidos salen de estilos.css) */
function hexDe(color: Color): string {
  if (esColorLibre(color)) return color
  const valor = getComputedStyle(document.documentElement).getPropertyValue(`--${color}`).trim().toLowerCase()
  return /^#[0-9a-f]{6}$/.test(valor) ? valor : MARFIL
}

interface Props {
  /** El color que tiene ahora la categoría */
  color: Color
  onCambiar: (color: ColorLibre) => void
}

export function RuedaDeColor({ color, onCambiar }: Props) {
  const libre = esColorLibre(color) ? color : null
  return (
    <label className={`muestra muestra-rueda${libre ? ' elegida' : ''}`}>
      <input
        type="color"
        aria-label="otro color"
        value={hexDe(color)}
        onChange={(e) => {
          const nuevo = e.target.value.toLowerCase()
          if (/^#[0-9a-f]{6}$/.test(nuevo) && nuevo !== libre) onCambiar(nuevo as ColorLibre)
        }}
      />
      {libre && <span className="rueda-centro" style={{ '--fondo-libre': libre } as CSSProperties} />}
    </label>
  )
}
