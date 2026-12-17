// Los colores de sus categorías: los escogidos (cada uno con su clase en estilos.css, y su letra
// ya revisada) o cualquiera que ella escoja con la rueda (#rrggbb). Para uno de la rueda, la letra
// se calcula aquí, como la de los escogidos: un tono muy oscuro del mismo color, o marfil si el
// fondo es oscuro. Siempre se lee: contraste de 4.5 o más, sobre cualquier color.

import type { Color, ColorLibre, ColorNombrado } from './semana'

/** El fondo de la app y la letra sobre los colores oscuros (el mismo de --marfil en estilos.css) */
export const MARFIL = '#faf5e6'
/** Solo para unos pocos colores de en medio, donde ni marfil ni el más oscuro alcanzan */
const BLANCO = '#ffffff'

export function esColorLibre(color: Color): color is ColorLibre {
  return color.startsWith('#')
}

/** Cómo se llama un color escogido, en palabras ("rosa fuerte") */
export function nombreDeColor(color: ColorNombrado): string {
  return color.replace('-', ' ')
}

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
}

function hex(canales: number[]): ColorLibre {
  return `#${canales.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`
}

/** Qué tan clara se ve (luminancia relativa, como la mide el contraste) */
export function luz(color: string): number {
  const f = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const [r, g, b] = rgb(color).map(f)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** El contraste entre dos colores: 4.5 o más se lee bien */
export function contraste(a: string, b: string): number {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

/** Tono (0–360), saturación y luz (0–1) */
function hsl(color: string): [number, number, number] {
  const [r, g, b] = rgb(color)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [(h * 60 + 360) % 360, s, l]
}

function deHsl(h: number, s: number, l: number): ColorLibre {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return hex([r + m, g + m, b + m])
}

/**
 * La letra para un color de la rueda. La oscura es el mismo tono, cada vez más bajito, hasta que
 * se lee muy bien (7) o hasta llegar a negro; la clara es marfil (o blanco, si marfil no alcanza).
 * Gana la que más se lee. Como negro o blanco siempre dan 4.58 o más, nunca queda por debajo de 4.5.
 */
export function letraSobre(fondo: ColorLibre): ColorLibre {
  const [h, s] = hsl(fondo)
  let oscura: ColorLibre = '#000000'
  for (let l = 25; l >= 0; l--) {
    oscura = deHsl(h, Math.min(s, 0.7), l / 100)
    if (contraste(fondo, oscura) >= 7) break
  }
  const clara = contraste(fondo, MARFIL) >= 4.5 ? MARFIL : BLANCO
  return contraste(fondo, oscura) >= contraste(fondo, clara) ? oscura : (clara as ColorLibre)
}

/** Casi del color del fondo de la app: lleva la orilla fina, como los bloques "para mí" */
export function esCasiDelFondo(color: ColorLibre): boolean {
  return contraste(color, MARFIL) < 1.2
}
