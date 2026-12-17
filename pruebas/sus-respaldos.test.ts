// Sus respaldos reales (privado/respaldo-*.json, del formato de antes) pasan al formato de
// categorías sin perder nada: cada bloque con sus horas, sus textos, su color y lo que abre;
// lo que escribió en cada hoja, idéntico; y ninguna de sus líneas de "por cada cosa".
// Solo corre en la compu donde existe privado/ (en GitHub se salta). Lee sus datos al momento
// de correr y nunca imprime su texto: si algo falla, solo dice qué parte.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { describe, expect, it } from 'vitest'
import { textoDeSemana } from '../src/logic/editar'
import { armarRespaldo, leerDatos } from '../src/logic/respaldo'
import { categoriaDe, DIAS, leerSemana } from '../src/logic/semana'

const carpeta = join(import.meta.dirname, '..', 'privado')
const respaldos = existsSync(carpeta) ? readdirSync(carpeta).filter((f) => /^respaldo-.*\.json$/.test(f)) : []

interface BloqueDeAntes {
  de: number
  a: number
  color: string
  emoji?: string
  nombre: string
  nombreLargo?: string
  detalle?: string
  abre: null | { espacio: string } | { liga: string } | { comida: string }
}

describe.skipIf(respaldos.length === 0)('sus respaldos reales', () => {
  respaldos.forEach((archivo, n) => {
    const cual = `respaldo ${n + 1}`
    const texto = readFileSync(join(carpeta, archivo), 'utf8')
    const crudo = JSON.parse(texto)
    const lectura = leerDatos(texto)

    it(`${cual}: se lee`, () => {
      expect(lectura.ok, `${cual}: no se pudo leer`).toBe(true)
    })
    if (!lectura.ok) return
    const { semana } = lectura

    it(`${cual}: cada bloque se queda con sus horas, sus textos, su color y lo que abre`, () => {
      for (const dia of DIAS) {
        const antes: BloqueDeAntes[] = crudo.dias[dia] ?? []
        const ahora = semana.dias[dia]
        expect(ahora.length, `${cual}, ${dia}: cambió cuántos bloques hay`).toBe(antes.length)
        antes.forEach((b, i) => {
          const a = ahora[i]
          const donde = `${cual}, ${dia}, bloque ${i + 1}`
          expect(a.de === b.de && a.a === b.a, `${donde}: cambiaron sus horas`).toBe(true)
          const mismosTextos =
            a.nombre === b.nombre &&
            a.nombreLargo === (b.nombreLargo || b.nombre) &&
            a.emoji === (b.emoji ?? '') &&
            a.detalle === (b.detalle ?? '')
          expect(mismosTextos, `${donde}: cambiaron sus textos`).toBe(true)
          const c = categoriaDe(semana, a.categoria)
          expect(c, `${donde}: su categoría no existe`).toBeDefined()
          if (!c) return
          expect(c.color === b.color, `${donde}: cambió su color`).toBe(true)
          if (b.abre === null) {
            expect(c.abre === null, `${donde}: ahora abre algo`).toBe(true)
          } else if ('espacio' in b.abre) {
            // Su hoja es la misma: la categoría lleva el id de su espacio (ahí está guardado lo que escribió)
            const espacio = crudo.espacios.find((e: { id: string }) => e.id === (b.abre as { espacio: string }).espacio)
            const misma = c.id === espacio.id && c.abre !== null && 'hoja' in c.abre && c.abre.hoja === espacio.tipo
            expect(misma, `${donde}: ya no abre la misma hoja`).toBe(true)
          } else if ('liga' in b.abre) {
            const clave = b.abre.liga
            const misma = c.abre !== null && 'liga' in c.abre && c.abre.liga === clave && semana.ligas[clave] === crudo.ligas[clave]
            expect(misma, `${donde}: ya no abre la misma liga`).toBe(true)
          } else {
            const misma = c.abre !== null && 'comida' in c.abre && c.abre.comida === b.abre.comida
            expect(misma, `${donde}: ya no es la misma comida`).toBe(true)
          }
        })
      }
    })

    it(`${cual}: sus hojas, sus ligas, sus horas, su fin de semana y su línea de dormir quedan igual`, () => {
      for (const espacio of crudo.espacios as { id: string; nombre: string; emoji: string; tipo: string }[]) {
        const c = categoriaDe(semana, espacio.id)
        const igual = c?.nombre === espacio.nombre && c.emoji === espacio.emoji && c.abre !== null && 'hoja' in c.abre && c.abre.hoja === espacio.tipo
        expect(igual, `${cual}: el espacio ${crudo.espacios.indexOf(espacio) + 1} no quedó como su categoría`).toBe(true)
      }
      expect(isDeepStrictEqual(lectura.hojas, crudo.hojas), `${cual}: cambió lo que escribió en sus hojas`).toBe(true)
      expect(isDeepStrictEqual(semana.ligas, crudo.ligas), `${cual}: cambiaron sus ligas`).toBe(true)
      expect(isDeepStrictEqual(semana.horas, crudo.horas), `${cual}: cambiaron sus horas`).toBe(true)
      expect(isDeepStrictEqual(semana.finde, crudo.finde), `${cual}: cambió su fin de semana`).toBe(true)
      expect(semana.dormir === crudo.dormir && semana.titulo === crudo.titulo, `${cual}: cambió su título o su línea de dormir`).toBe(true)
    })

    it(`${cual}: ninguna de sus líneas de "por cada cosa" se pierde`, () => {
      for (const [i, linea] of (crudo.porCadaCosa as { texto: string }[]).entries()) {
        const sigue =
          semana.categorias.some((c) => c.resumen === linea.texto) || semana.porCadaCosa.some((r) => r.texto === linea.texto)
        expect(sigue, `${cual}: se perdió su línea ${i + 1}`).toBe(true)
      }
    })

    it(`${cual}: guardada y leída otra vez, y en su respaldo nuevo, queda idéntica`, () => {
      const guardada = textoDeSemana(semana)
      const otraVez = leerSemana(guardada)
      expect(otraVez.ok && isDeepStrictEqual(otraVez.semana, semana), `${cual}: cambió al guardarse`).toBe(true)
      if (!otraVez.ok) return
      expect(textoDeSemana(otraVez.semana) === guardada, `${cual}: el texto guardado cambió`).toBe(true)

      const nuevo = leerDatos(armarRespaldo(guardada, lectura.hojas ?? {}))
      expect(nuevo.ok, `${cual}: su respaldo nuevo no se pudo leer`).toBe(true)
      if (!nuevo.ok) return
      expect(isDeepStrictEqual(nuevo.semana, semana), `${cual}: la semana cambió en su respaldo nuevo`).toBe(true)
      expect(isDeepStrictEqual(nuevo.hojas, lectura.hojas), `${cual}: sus hojas cambiaron en su respaldo nuevo`).toBe(true)
    })
  })
})
