// Revisa que SU semana real entre con su liga de instalación y que quepa sin deslizar en su teléfono.
// Solo corre en la compu donde existe privado/ (en GitHub se salta).
// Su semana se lee al momento de correr: no se escribe aquí ni se toman capturas.

import { expect, test } from '@playwright/test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { armarRespaldoInicial } from '../scripts/liga.mjs'
import { abrirConLiga, revisarQueCabe, revisarQueNoHayRojo, revisarQueSeLee } from './ayuda'

const ruta = join(import.meta.dirname, '..', 'privado', 'semana.json')
const respaldos = existsSync(join(ruta, '..'))
  ? readdirSync(join(ruta, '..')).filter((f) => /^respaldo-.*\.json$/.test(f))
  : []
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie']

test.skip(!existsSync(ruta), 'solo corre donde está la carpeta privado/')

// Su teléfono: iPhone 17 Pro (402 × 874). La de ejemplo se revisa en las otras dos medidas.
test.use({ viewport: { width: 402, height: 874 } })

test('su semana real se pega, cabe sin deslizar y ningún bloque corta su texto', async ({ page }) => {
  test.skip(test.info().project.name !== '440x956', 'con una vez basta: la medida es la de su teléfono')
  // Igual que ella: abre su liga de instalación (con su semana y sus listas)
  await abrirConLiga(page, armarRespaldoInicial(join(ruta, '..')))
  await revisarQueCabe(page)
})

// Sus respaldos (del formato de antes): al actualizar la app, su semana se ve igual que antes
respaldos.forEach((archivo, n) => {
  test(`su respaldo ${n + 1}: cada bloque con su color de antes, se lee y cabe sin deslizar`, async ({ page }) => {
    test.skip(test.info().project.name !== '440x956', 'con una vez basta: la medida es la de su teléfono')
    const texto = readFileSync(join(ruta, '..', archivo), 'utf8')
    await abrirConLiga(page, texto)
    const crudo = JSON.parse(texto)
    for (const dia of DIAS) {
      const bloques = page.locator(`.columna[data-dia="${dia}"] .bloque`)
      await expect(bloques, `${dia}: cuántos bloques`).toHaveCount(crudo.dias[dia].length)
      for (const [i, b] of crudo.dias[dia].entries()) {
        await expect(bloques.nth(i), `${dia}, bloque ${i + 1}: su color`).toHaveClass(new RegExp(`color-${b.color}`))
      }
    }
    await revisarQueCabe(page)
    await revisarQueSeLee(page)
    await revisarQueNoHayRojo(page)
  })
})
