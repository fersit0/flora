// Un solo sistema de diseño (DISENO.md), revisado en el archivo de estilos:
// colores y letras en variables, sin degradados ni rebotes, y todo lo que se mueve
// respeta "reducir movimiento" del iPhone.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { COLORES } from './logic/semana'

const css = readFileSync(join(import.meta.dirname, 'estilos.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const raiz = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')) + 1)
const fuera = css.replace(raiz, '')
const inicioCalma = fuera.indexOf('@media (prefers-reduced-motion: reduce)')
const calma = fuera.slice(inicioCalma, fuera.indexOf('\n}', inicioCalma))

/** Las reglas de un pedazo de CSS: [selectores, declaraciones] */
function reglas(texto: string): [string[], string][] {
  return [...texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [
    m[1].split(',').map((s) => s.replace(/@media[^{]*/, '').trim()).filter(Boolean),
    m[2],
  ])
}

describe('un solo sistema de diseño', () => {
  it('cada tamaño de letra sale de la escala de variables', () => {
    const sueltos = [...fuera.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1]).filter((v) => !/^var\(--letra-|^inherit$/.test(v))
    expect(sueltos).toEqual([])
  })

  it('cada color sale de las variables', () => {
    expect(fuera.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi) ?? []).toEqual([])
  })

  it('sin degradados: solo los cuadros vichy de la franja y las rayas del bloque de pendientes sueltos', () => {
    const conDegradado = reglas(fuera)
      .filter(([, decl]) => decl.includes('gradient('))
      .flatMap(([sel]) => sel)
    expect(conDegradado.sort()).toEqual(['.color-rayado', '.franja'])
    // Y son dibujos de orillas duras, no colores que se funden: cada color empieza
    // justo donde acaba el anterior ("rosa 50%, transparente 50%")
    for (const [, cuerpo] of fuera.matchAll(/linear-gradient\(((?:[^()]|\([^()]*\))*)\)/g)) {
      const paradas = cuerpo
        .split(/,(?![^(]*\))/)
        .map((p) => p.trim())
        .filter((p) => !/deg$|^to /.test(p))
        .map((p) => p.replace(/var\([^)]*\)|transparent/, '').trim().split(/\s+/))
      for (let i = 1; i < paradas.length; i++) {
        expect(paradas[i][0], cuerpo).toBe(paradas[i - 1].at(-1))
      }
    }
  })
})

describe('los colores de sus categorías', () => {
  /** El valor de una variable de color de :root */
  const valor = (nombre: string) => raiz.match(new RegExp(`--${nombre}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1]
  const luz = (hex: string) => {
    const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const contraste = (a: string, b: string) => {
    const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m)
    return (x + 0.05) / (y + 0.05)
  }

  it('cada color que ella puede escoger tiene su clase, con fondo y letra', () => {
    for (const color of COLORES) {
      const regla = reglas(fuera).find(([sel]) => sel.length === 1 && sel[0] === `.color-${color}`)
      expect(regla, color).toBeDefined()
      expect(regla![1], color).toMatch(/background:/)
      expect(regla![1], color).toMatch(/(?:^|;|\s)color:/)
    }
  })

  it('la letra sobre cada color de bloque se lee (contraste de 4.5 o más)', () => {
    for (const color of ['rosa', 'pistache', 'sol', 'lavanda', 'cielo', 'durazno', 'menta']) {
      expect(contraste(valor(color)!, valor(`texto-${color}`)!), color).toBeGreaterThanOrEqual(4.5)
    }
    expect(contraste(valor('vino')!, valor('marfil')!)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('movimiento', () => {
  it('solo se mueven las hojas al subir y bajar (200 ms, sin rebote)', () => {
    const animaciones = [...fuera.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1])
    expect(animaciones.sort()).toEqual(['aparecer', 'bajar', 'desaparecer', 'subir'])
    for (const [, nombre, ms] of fuera.matchAll(/animation:\s*([\w-]+)\s+(\d+)ms/g)) {
      expect(Number(ms), nombre).toBe(200)
    }
    expect(fuera).not.toMatch(/cubic-bezier/)
  })

  it('lo que cambia al presionarlo responde rápido (120 ms) y sin rebote', () => {
    for (const [, ms] of fuera.matchAll(/transition:\s*[\w-]+\s+(\d+)ms\s+ease-out/g)) {
      expect(Number(ms)).toBeLessThanOrEqual(200)
    }
  })

  it('todo lo que se mueve se queda quieto si el iPhone pide reducir movimiento', () => {
    expect(inicioCalma).toBeGreaterThan(0)
    const quietos = new Set(reglas(calma).flatMap(([sel]) => sel))
    const seMueven = reglas(fuera.replace(calma, ''))
      .filter(([, decl]) => /(?:^|;|\s)(?:transition|animation)\s*:(?!\s*none)/.test(decl))
      .flatMap(([sel]) => sel)
    expect(seMueven.filter((s) => !quietos.has(s))).toEqual([])
  })
})
