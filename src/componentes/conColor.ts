// La clase (y, para uno de la rueda, el estilo) que pinta algo del color de una categoría:
// sus bloques, la pastilla de su hoja y su punto en las listas.

import type { CSSProperties } from 'react'
import { esCasiDelFondo, esColorLibre, letraSobre } from '../logic/colores'
import type { Color } from '../logic/semana'

export function conColor(color: Color, clase: string): { className: string; style?: CSSProperties } {
  if (!esColorLibre(color)) return { className: `${clase} color-${color}` }
  return {
    className: `${clase} color-libre${esCasiDelFondo(color) ? ' color-libre-claro' : ''}`,
    style: { '--fondo-libre': color, '--letra-libre': letraSobre(color) } as CSSProperties,
  }
}
