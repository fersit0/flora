import { describe, expect, it } from 'vitest'
import { contraste, esCasiDelFondo, esColorLibre, letraSobre, MARFIL, nombreDeColor } from './colores'
import type { ColorLibre } from './semana'

/** Todos los colores de 15 en 15 por canal: 5,832 fondos, de negro a blanco */
function muchosColores(): ColorLibre[] {
  const pasos = Array.from({ length: 18 }, (_, i) => Math.min(i * 15, 255))
  return pasos.flatMap((r) =>
    pasos.flatMap((g) => pasos.map((b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}` as ColorLibre)),
  )
}

describe('los colores de la rueda', () => {
  it('se distinguen de los escogidos', () => {
    expect(esColorLibre('#3a7bd5')).toBe(true)
    expect(esColorLibre('lavanda')).toBe(false)
    expect(esColorLibre('azul-noche')).toBe(false)
  })

  it('los escogidos se nombran en palabras', () => {
    expect(nombreDeColor('rosa-fuerte')).toBe('rosa fuerte')
    expect(nombreDeColor('azul-noche')).toBe('azul noche')
    expect(nombreDeColor('lavanda')).toBe('lavanda')
  })
})

describe('la letra sobre un color de la rueda', () => {
  it('se lee sobre cualquier color (contraste de 4.5 o más)', () => {
    const bajos = muchosColores().filter((fondo) => contraste(fondo, letraSobre(fondo)) < 4.5)
    expect(bajos).toEqual([])
  })

  it('también en los colores de en medio, los más difíciles', () => {
    for (const fondo of ['#767676', '#777777', '#808080', '#ff0000', '#00ff00', '#0000ff', '#ff00ff', '#e2639c'] as const) {
      expect(contraste(fondo, letraSobre(fondo)), fondo).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('sobre un color claro, es un tono muy oscuro del mismo color (como la de los escogidos)', () => {
    // Sobre un lila claro: un morado muy oscuro, que se lee muy bien
    const letra = letraSobre('#d9c8f0')
    expect(contraste('#d9c8f0', letra)).toBeGreaterThanOrEqual(7)
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(letra.slice(i, i + 2), 16))
    expect(b).toBeGreaterThan(g) // tira a morado, no a gris
    expect(r).toBeGreaterThan(g)
  })

  it('sobre un color oscuro, es marfil (como sobre vino)', () => {
    expect(letraSobre('#2e3f6b')).toBe(MARFIL)
    expect(letraSobre('#000000')).toBe(MARFIL)
    expect(letraSobre('#123d2a')).toBe(MARFIL)
  })

  it('sobre blanco o negro también', () => {
    expect(contraste('#ffffff', letraSobre('#ffffff'))).toBeGreaterThanOrEqual(7)
    expect(contraste('#000000', letraSobre('#000000'))).toBeGreaterThanOrEqual(7)
  })
})

describe('un color casi igual al fondo de la app', () => {
  it('lleva orilla (si no, el bloque no se vería)', () => {
    expect(esCasiDelFondo('#ffffff')).toBe(true)
    expect(esCasiDelFondo('#fffdf6')).toBe(true)
    expect(esCasiDelFondo(MARFIL)).toBe(true)
  })

  it('uno que sí se distingue, no', () => {
    expect(esCasiDelFondo('#c7b5e6')).toBe(false)
    expect(esCasiDelFondo('#e7d5b2')).toBe(false)
    expect(esCasiDelFondo('#2e3f6b')).toBe(false)
  })
})
