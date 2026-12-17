// Fase 7: sus categorías ("de qué es") se cambian y se agregan desde la app: nombre, emoji,
// color (19 escogidos, o cualquiera con la rueda) y qué abren. Y la línea de cada hoja se edita tocándola.
// "Su semana" aquí es la de ejemplo (inventada), como si fuera la suya.

import { expect, test, type Locator, type Page } from '@playwright/test'
import ejemplo from '../src/datos/semana-ejemplo.json' with { type: 'json' }
import {
  abrirConLiga,
  abrirHoja,
  revisarQueCabe,
  revisarQueNoHayRojo,
  revisarQueNoSeMueveDeLado,
  revisarQueSeLee,
  revisarQueSeToca,
} from './ayuda'

/**
 * Toca y espera a que el siguiente toque cuente: en una hoja, dos toques seguidos en el mismo
 * lugar sobre cosas distintas son un doble toque, y el segundo se ignora.
 */
async function tocar(cosa: Locator) {
  await cosa.click()
  await cosa.page().waitForTimeout(350)
}

async function editarMiSemana(page: Page) {
  const hoja = await abrirHoja(page, 'ajustes')
  await hoja.getByRole('button', { name: 'editar mi semana' }).click()
  await expect(hoja).toBeHidden()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('editando')
}

async function cerrarEditor(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'listo' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

async function terminarDeEditar(page: Page) {
  await page.getByRole('button', { name: 'listo' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Flora')
}

const bloqueEn = (page: Page, dia: string, nombre: string) =>
  page.locator(`.columna[data-dia="${dia}"] .bloque`, { hasText: nombre })

const titulo = (hoja: Locator) => hoja.getByRole('heading', { level: 2 })

/** Desde un bloque del modo edición, abre "mis categorías" */
async function misCategorias(page: Page, bloque = 'caminar') {
  const hoja = await abrirHoja(page, bloque)
  await tocar(hoja.getByRole('button', { name: 'editar', exact: true }))
  await expect(titulo(hoja)).toHaveText('mis categorías')
  return hoja
}

test.describe('sus categorías', () => {
  test.beforeEach(async ({ page }) => {
    await abrirConLiga(page)
    await editarMiSemana(page)
  })

  test('cambiar el nombre, el emoji y el color de una: se ve en toda su semana y se queda', async ({ page }) => {
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Velas Marea/ }))
    await expect(titulo(hoja)).toHaveText('🕯️ Velas Marea')
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('Velas Luna')
    await hoja.getByRole('textbox', { name: 'emoji' }).fill('🌙')
    await hoja.getByRole('button', { name: 'lavanda' }).click()
    await expect(hoja.getByRole('button', { name: 'lavanda' })).toHaveAttribute('aria-pressed', 'true')
    await expect(hoja.getByRole('button', { name: 'rosa', exact: true })).toHaveAttribute('aria-pressed', 'false')
    await expect(hoja.getByRole('status')).toHaveText('')
    // Sus tres bloques cambian de color al momento, atrás de la hoja
    for (const [dia, nombre] of [
      ['lun', 'grabar Velas'],
      ['mié', 'editar Velas'],
      ['vie', 'entrega'],
    ]) {
      await expect(bloqueEn(page, dia, nombre)).toHaveClass(/color-lavanda/)
    }

    // "listo" regresa a la lista, y "listo" otra vez al bloque
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await expect(titulo(hoja)).toHaveText('mis categorías')
    await expect(hoja.getByRole('button', { name: /🌙 Velas Luna/ })).toBeVisible()
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await expect(titulo(hoja)).toContainText('caminar')
    await expect(hoja.getByRole('button', { name: 'Velas Luna', exact: true })).toBeVisible()
    await cerrarEditor(page)
    await terminarDeEditar(page)

    await page.reload()
    await expect(bloqueEn(page, 'vie', 'entrega')).toHaveClass(/color-lavanda/)
    // Los bloques se quedan con su emoji; la hoja lleva el nombre y emoji nuevos
    await expect(bloqueEn(page, 'lun', 'grabar Velas')).toContainText('🕯️')
    const velas = await abrirHoja(page, 'grabar Velas')
    await expect(titulo(velas)).toHaveText(/🌙\s*Velas Luna/)
    await expect(velas.locator('.pastilla')).toHaveClass(/color-lavanda/)
    await page.keyboard.press('Escape')
    await revisarQueCabe(page)
    await revisarQueSeLee(page)
  })

  test('una nueva desde un bloque queda para ese bloque, con color que no usa y su propia hoja', async ({ page }) => {
    const hoja = await abrirHoja(page, 'caminar')
    await tocar(hoja.getByRole('button', { name: '+ nueva' }))
    await expect(titulo(hoja)).toHaveText('categoría nueva')
    await expect(hoja.getByRole('textbox', { name: 'nombre' })).toBeFocused()
    // Escoge sola un color que todavía no tiene ninguna
    await expect(hoja.getByRole('button', { name: 'lavanda' })).toHaveAttribute('aria-pressed', 'true')
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('Estudio Coral')
    await hoja.getByRole('textbox', { name: 'emoji' }).fill('🪸')
    await hoja.getByRole('button', { name: 'ideas', exact: true }).click()
    await expect(titulo(hoja)).toHaveText('🪸 Estudio Coral')
    await expect(bloqueEn(page, 'lun', 'caminar')).toHaveClass(/color-lavanda/)
    // El otro "caminar" (miércoles) no cambió
    await expect(bloqueEn(page, 'mié', 'caminar')).toHaveClass(/color-papel/)

    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await expect(titulo(hoja)).toContainText('caminar')
    await expect(hoja.getByRole('button', { name: 'Estudio Coral' })).toHaveAttribute('aria-pressed', 'true')
    // El bloque ya existía: se queda con su emoji
    await expect(hoja.getByRole('textbox', { name: 'emoji' })).toHaveValue('🚶‍♀️')
    await cerrarEditor(page)
    await terminarDeEditar(page)

    const coral = await abrirHoja(page, 'caminar')
    await expect(titulo(coral)).toHaveText(/🪸\s*Estudio Coral/)
    await expect(coral.getByRole('region', { name: 'ideas' })).toBeVisible()
  })

  test('en un bloque nuevo, la categoría nueva trae su emoji', async ({ page }) => {
    const hoja = await abrirHoja(page, 'agregar el lun a las 7')
    await tocar(hoja.getByRole('button', { name: '+ nueva' }))
    await hoja.getByRole('textbox', { name: 'emoji' }).fill('🎨')
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('pintura')
    await hoja.getByRole('button', { name: 'nada', exact: true }).click()
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await expect(titulo(hoja)).toHaveText('bloque nuevo')
    await expect(hoja.getByRole('button', { name: 'pintura' })).toHaveAttribute('aria-pressed', 'true')
    await expect(hoja.getByRole('textbox', { name: 'emoji' })).toHaveValue('🎨')
    // Sin nombre todavía no hay bloque; al ponérselo, se agrega con esa categoría
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('pintar')
    await cerrarEditor(page)
    await expect(bloqueEn(page, 'lun', 'pintar')).toContainText('🎨')
    await expect(bloqueEn(page, 'lun', 'pintar')).toHaveClass(/color-lavanda/)
    await revisarQueCabe(page)
  })

  test('el nombre no se queda vacío ni repetido: lo dice amable y guarda el último que servía', async ({ page }) => {
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Café Lirio/ }))
    const nombre = hoja.getByRole('textbox', { name: 'nombre' })
    await nombre.fill('')
    await expect(hoja.getByRole('status')).toHaveText('ponle un nombre.')
    await nombre.fill('agencia nube')
    await expect(hoja.getByRole('status')).toHaveText('ya tienes una que se llama «Agencia Nube».')
    await revisarQueNoHayRojo(page)
    await nombre.fill('Café Lirio centro')
    await expect(hoja.getByRole('status')).toHaveText('')
    await nombre.fill('')
    // Al salir de la categoría se queda el último nombre que servía
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await expect(hoja.getByRole('button', { name: /☕ Café Lirio centro/ })).toBeVisible()
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await cerrarEditor(page)
    await terminarDeEditar(page)
    await page.reload()
    const cafe = await abrirHoja(page, 'fotos Café')
    await expect(titulo(cafe)).toHaveText(/☕\s*Café Lirio centro/)
  })

  test('se borra una que ya no usa ningún bloque; la que usan sus bloques, no', async ({ page }) => {
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Velas Marea/ }))
    await expect(hoja.getByRole('button', { name: 'borrar esta categoría' })).toHaveCount(0)
    await tocar(hoja.getByRole('button', { name: 'listo' }))

    // Una nueva desde la lista no se le pone a ningún bloque
    await tocar(hoja.getByRole('button', { name: '+ nueva' }))
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('viajes')
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await expect(titulo(hoja)).toHaveText('mis categorías')
    await tocar(hoja.getByRole('button', { name: /viajes/ }))
    await tocar(hoja.getByRole('button', { name: 'borrar esta categoría' }))
    // Pide un segundo toque, para que no se borre sin querer
    await expect(hoja.getByRole('button', { name: /viajes/ })).toHaveCount(0)
    await tocar(hoja.getByRole('button', { name: 'toca otra vez para borrarla' }))
    await expect(titulo(hoja)).toHaveText('mis categorías')
    await expect(hoja.getByRole('button', { name: /viajes/ })).toHaveCount(0)

    // El bloque se quedó como estaba
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await expect(hoja.getByRole('button', { name: 'para mí', exact: true })).toHaveAttribute('aria-pressed', 'true')
  })

  test('una que abre una liga: la liga se pega ahí mismo, el bloque la abre y sale en ajustes', async ({ page }) => {
    const hoja = await abrirHoja(page, 'caminar')
    await tocar(hoja.getByRole('button', { name: '+ nueva' }))
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('música')
    await hoja.getByRole('button', { name: 'una liga' }).click()
    const campo = hoja.getByRole('textbox', { name: 'su liga' })
    await campo.fill('hola')
    await campo.press('Enter')
    await expect(hoja.getByText('esa liga no la pude leer.')).toBeVisible()
    await campo.fill('https://example.com/musica')
    await campo.press('Enter')
    await expect(hoja.getByText('esa liga no la pude leer.')).toHaveCount(0)
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await cerrarEditor(page)
    await terminarDeEditar(page)

    await expect(page.locator('.columna[data-dia="lun"] a.bloque', { hasText: 'caminar' })).toHaveAttribute(
      'href',
      'https://example.com/musica',
    )
    const ajustes = await abrirHoja(page, 'ajustes')
    await expect(ajustes.getByRole('textbox', { name: 'música' })).toHaveValue('https://example.com/musica')
  })

  test('con el nombre vacío, lo demás (como el color) sí se guarda', async ({ page }) => {
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Velas Marea/ }))
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('')
    await expect(hoja.getByRole('status')).toHaveText('ponle un nombre.')
    await hoja.getByRole('button', { name: 'cielo' }).click()
    await expect(bloqueEn(page, 'lun', 'grabar Velas')).toHaveClass(/color-cielo/)
    // El aviso del nombre sigue mientras el nombre no sirva
    await expect(hoja.getByRole('status')).toHaveText('ponle un nombre.')
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await expect(hoja.getByRole('button', { name: /Velas Marea/ })).toBeVisible()
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await cerrarEditor(page)
    await terminarDeEditar(page)
    await page.reload()
    await expect(bloqueEn(page, 'vie', 'entrega')).toHaveClass(/color-cielo/)
  })

  test('si algo no se pudo guardar, lo dice; el siguiente cambio que sí se guarda lleva todo', async ({ page }) => {
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Velas Marea/ }))
    // El teléfono no deja guardar (por ejemplo, se quedó sin lugar)
    await page.evaluate(() => {
      const w = window as unknown as { putDeVerdad: unknown }
      w.putDeVerdad = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('sin lugar', 'QuotaExceededError')
      }
    })
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('Velas Luna')
    await expect(hoja.getByRole('status')).toHaveText('no lo pude guardar: intenta otra vez.')
    await revisarQueNoHayRojo(page)
    // Ya deja otra vez
    await page.evaluate(() => {
      const w = window as unknown as { putDeVerdad: typeof IDBObjectStore.prototype.put }
      IDBObjectStore.prototype.put = w.putDeVerdad
    })
    await hoja.getByRole('button', { name: 'menta' }).click()
    await expect(hoja.getByRole('status')).toHaveText('')
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await cerrarEditor(page)
    await terminarDeEditar(page)
    await page.reload()
    await expect(bloqueEn(page, 'lun', 'grabar Velas')).toHaveClass(/color-menta/)
    const velas = await abrirHoja(page, 'grabar Velas')
    await expect(titulo(velas)).toHaveText(/Velas Luna/)
  })

  test('las comidas cambian nombre, emoji y color, pero no lo que abren', async ({ page }) => {
    const hoja = await misCategorias(page)
    await expect(hoja.getByRole('button', { name: /cena una comida/ })).toBeVisible()
    await tocar(hoja.getByRole('button', { name: /cena una comida/ }))
    await expect(hoja.getByRole('group', { name: 'color' })).toBeVisible()
    await expect(hoja.getByRole('group', { name: 'qué abre' })).toHaveCount(0)
    await hoja.getByRole('button', { name: 'durazno' }).click()
    await expect(bloqueEn(page, 'lun', 'cena')).toHaveClass(/color-durazno/)
  })

  test('cada vista se lee, se toca bien, no regaña y nada se sale de lado', async ({ page }) => {
    const hoja = await misCategorias(page)
    for (const revisar of [revisarQueSeLee, revisarQueSeToca, revisarQueNoHayRojo, revisarQueNoSeMueveDeLado]) {
      await revisar(page)
    }
    await tocar(hoja.getByRole('button', { name: /crear lo mío/ }))
    await expect(hoja.getByRole('textbox', { name: 'su liga' })).toHaveValue('https://example.com/')
    for (const revisar of [revisarQueSeLee, revisarQueSeToca, revisarQueNoHayRojo, revisarQueNoSeMueveDeLado]) {
      await revisar(page)
    }
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await tocar(hoja.getByRole('button', { name: '+ nueva' }))
    for (const revisar of [revisarQueSeLee, revisarQueSeToca, revisarQueNoHayRojo, revisarQueNoSeMueveDeLado]) {
      await revisar(page)
    }
  })

  test('con los colores nuevos, su semana se lee y cabe', async ({ page }) => {
    const hoja = await misCategorias(page)
    const cambios = [
      [/Agencia Nube/, 'rosa fuerte', 'lun', 'Agencia'],
      [/Velas Marea/, 'coral', 'lun', 'grabar Velas'],
      [/Café Lirio/, 'arena', 'mar', 'Café Lirio'],
      [/💡 ideas/, 'salvia', 'vie', 'anotar ideas'],
      [/para mí/, 'turquesa', 'lun', 'caminar'],
      [/^\W*comida/, 'lila', 'lun', 'comida'],
      [/^\W*cena/, 'azul noche', 'lun', 'cena'],
      [/^\W*desayuno/, 'chocolate', 'mar', 'desayuno'],
      [/crear lo mío/, 'bosque', 'mar', 'crear lo mío'],
    ] as const
    for (const [categoria, color] of cambios) {
      await tocar(hoja.getByRole('button', { name: categoria }))
      await hoja.getByRole('button', { name: color, exact: true }).click()
      await tocar(hoja.getByRole('button', { name: 'listo' }))
    }
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await cerrarEditor(page)
    await terminarDeEditar(page)
    for (const [, color, dia, nombre] of cambios) {
      const clase = `color-${color.replace(' ', '-')}`
      await expect(bloqueEn(page, dia, nombre).first(), nombre).toHaveClass(new RegExp(`${clase}(\\s|$)`))
    }
    await revisarQueSeLee(page)
    await revisarQueCabe(page)
    await revisarQueNoHayRojo(page)
  })

  test('la rueda: cualquier color se ve al momento en sus bloques, se queda y entra en su respaldo', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Velas Marea/ }))
    await expect(hoja.getByRole('group', { name: 'color' }).getByRole('button')).toHaveCount(19)
    const rueda = hoja.getByLabel('otro color')
    // Empieza desde el color que tiene (rosa), para ajustarlo de ahí
    await expect(rueda).toHaveValue('#e7a3be')
    await rueda.fill('#3a7bd5')
    // Sus tres bloques cambian al momento, atrás de la hoja; la rueda queda escogida y ninguna muestra
    for (const [dia, nombre] of [['lun', 'grabar Velas'], ['mié', 'editar Velas'], ['vie', 'entrega']]) {
      await expect(bloqueEn(page, dia, nombre)).toHaveCSS('background-color', 'rgb(58, 123, 213)')
    }
    await expect(hoja.locator('.muestra-rueda')).toHaveClass(/elegida/)
    await expect(hoja.locator('.muestra[aria-pressed="true"]')).toHaveCount(0)
    for (const revisar of [revisarQueSeLee, revisarQueSeToca, revisarQueNoSeMueveDeLado]) {
      await revisar(page)
    }

    // Se queda: al volver a abrir la app, su semana y su hoja siguen de ese color
    await page.reload()
    await page.locator('.bloque').first().waitFor()
    await expect(bloqueEn(page, 'lun', 'grabar Velas')).toHaveCSS('background-color', 'rgb(58, 123, 213)')
    await revisarQueSeLee(page)
    const velas = await abrirHoja(page, 'grabar Velas')
    await expect(velas.locator('.pastilla')).toHaveCSS('background-color', 'rgb(58, 123, 213)')
    await revisarQueSeLee(page)
    await page.keyboard.press('Escape')
    await expect(velas).toBeHidden()

    const ajustes = await abrirHoja(page, 'ajustes')
    await ajustes.getByRole('button', { name: 'copiar respaldo' }).click()
    await expect(ajustes.getByText('copiado ☆ pégalo en tu WhatsApp')).toBeVisible()
    const respaldo = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))
    expect(respaldo.categorias).toContainEqual(expect.objectContaining({ id: 'velas', color: '#3a7bd5' }))
  })

  test('de la rueda se regresa a un color escogido con un toque', async ({ page }) => {
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Velas Marea/ }))
    await hoja.getByLabel('otro color').fill('#3a7bd5')
    await expect(bloqueEn(page, 'lun', 'grabar Velas')).toHaveClass(/color-libre/)
    await hoja.getByRole('button', { name: 'lavanda' }).click()
    await expect(bloqueEn(page, 'lun', 'grabar Velas')).toHaveClass(/color-lavanda/)
    await expect(bloqueEn(page, 'lun', 'grabar Velas')).not.toHaveClass(/color-libre/)
    await expect(hoja.getByRole('button', { name: 'lavanda' })).toHaveAttribute('aria-pressed', 'true')
    await expect(hoja.locator('.muestra-rueda')).not.toHaveClass(/elegida/)
    // Y la rueda ahora empieza desde lavanda
    await expect(hoja.getByLabel('otro color')).toHaveValue('#c7b5e6')
  })

  test('sobre cualquier color de la rueda su semana se lee, y uno casi blanco lleva orilla', async ({ page }) => {
    const hoja = await misCategorias(page)
    // Los más difíciles: gris de en medio, rojo puro, blanco, casi negro y amarillo puro
    for (const [categoria, color] of [
      [/Agencia Nube/, '#808080'],
      [/Velas Marea/, '#ff0000'],
      [/Café Lirio/, '#ffffff'],
      [/💡 ideas/, '#101010'],
      [/para mí/, '#ffff00'],
    ] as const) {
      await tocar(hoja.getByRole('button', { name: categoria }))
      await hoja.getByLabel('otro color').fill(color)
      await tocar(hoja.getByRole('button', { name: 'listo' }))
    }
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await cerrarEditor(page)
    await terminarDeEditar(page)
    const blanco = bloqueEn(page, 'mar', 'Café Lirio')
    await expect(blanco).toHaveClass(/color-libre-claro/)
    await expect(blanco).toHaveCSS('border-top-color', 'rgba(110, 30, 59, 0.22)')
    await expect(bloqueEn(page, 'lun', 'Agencia').first()).not.toHaveClass(/color-libre-claro/)
    await revisarQueSeLee(page)
    await revisarQueCabe(page)
    // El rojo lo escogió ella: es suyo, no un aviso de la app
    await revisarQueNoHayRojo(page)
  })

  test('sus categorías entran en su respaldo, y el respaldo las regresa', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Velas Marea/ }))
    await hoja.getByRole('textbox', { name: 'nombre' }).fill('Velas Luna')
    await hoja.getByRole('button', { name: 'menta' }).click()
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    await cerrarEditor(page)
    await terminarDeEditar(page)
    const ajustes = await abrirHoja(page, 'ajustes')
    await ajustes.getByRole('button', { name: 'copiar respaldo' }).click()
    await expect(ajustes.getByText('copiado ☆ pégalo en tu WhatsApp')).toBeVisible()
    const respaldo = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))
    expect(respaldo.version).toBe(2)
    expect(respaldo.categorias).toContainEqual(expect.objectContaining({ id: 'velas', nombre: 'Velas Luna', color: 'menta' }))
    expect(respaldo.dias.lun.find((b: { nombre: string }) => b.nombre === 'grabar Velas').categoria).toBe('velas')
  })
})

test.describe('lo que escribió en sus hojas no se pierde', () => {
  test('una categoría sin bloques pero con cosas anotadas en su hoja no se borra; una vacía, sí', async ({ page }) => {
    const LISTA = '☕CAFÉ LIRIO ABRIL☕\nSemana 1\nFotos terraza 2/04'
    await abrirConLiga(page, JSON.stringify({ ...ejemplo, hojas: { cafe: { pendientes: [], contenidos: LISTA, ideas: [] } } }))
    await editarMiSemana(page)
    // Sus bloques pasan a "para mí": Café Lirio e ideas se quedan sin bloques
    for (const nombre of ['Café Lirio', 'fotos Café', 'anotar ideas']) {
      const hoja = await abrirHoja(page, nombre)
      await hoja.getByRole('button', { name: 'para mí', exact: true }).click()
      await cerrarEditor(page)
    }
    const hoja = await misCategorias(page)
    await tocar(hoja.getByRole('button', { name: /Café Lirio/ }))
    await expect(hoja.getByText('su hoja tiene cosas anotadas, por eso no se borra.')).toBeVisible()
    await expect(hoja.getByRole('button', { name: 'borrar esta categoría' })).toHaveCount(0)
    await revisarQueSeLee(page)
    await tocar(hoja.getByRole('button', { name: 'listo' }))
    // La de ideas no tiene nada anotado: esa sí se puede borrar
    await tocar(hoja.getByRole('button', { name: /💡 ideas/ }))
    await tocar(hoja.getByRole('button', { name: 'borrar esta categoría' }))
    await tocar(hoja.getByRole('button', { name: 'toca otra vez para borrarla' }))
    await expect(titulo(hoja)).toHaveText('mis categorías')
    await expect(hoja.getByRole('button', { name: /💡 ideas/ })).toHaveCount(0)
    await expect(hoja.getByRole('button', { name: /Café Lirio/ })).toBeVisible()
  })
})

test.describe('la línea de cada hoja', () => {
  test.beforeEach(async ({ page }) => {
    await abrirConLiga(page)
  })

  test('se cambia tocándola: Enter la guarda, y se queda', async ({ page }) => {
    let hoja = await abrirHoja(page, 'grabar Velas')
    await tocar(hoja.getByRole('button', { name: 'lunes grabo, miércoles edito, viernes entrego.' }))
    const campo = hoja.getByRole('textbox', { name: 'qué toca cada día' })
    await expect(campo).toBeFocused()
    // El cursor queda al final, para seguir escribiendo
    await page.keyboard.type(' sábado descanso.')
    await expect(campo).toHaveValue('lunes grabo, miércoles edito, viernes entrego. sábado descanso.')
    await campo.press('Enter')
    await expect(campo).toBeHidden()
    // Tocarla no jaló ni cerró la hoja
    await expect(hoja).toBeVisible()
    await expect(hoja.locator('.hoja-resumen')).toHaveText('lunes grabo, miércoles edito, viernes entrego. sábado descanso.')
    await page.keyboard.press('Escape')

    await page.reload()
    hoja = await abrirHoja(page, 'grabar Velas')
    await expect(hoja.locator('.hoja-resumen')).toHaveText('lunes grabo, miércoles edito, viernes entrego. sábado descanso.')
    // También la ve en las otras hojas de la misma categoría
    await page.keyboard.press('Escape')
    await expect(hoja).toBeHidden()
    hoja = await abrirHoja(page, 'entrega')
    await expect(hoja.locator('.hoja-resumen')).toHaveText('lunes grabo, miércoles edito, viernes entrego. sábado descanso.')
  })

  test('Escape la deja como estaba, y la hoja sigue abierta', async ({ page }) => {
    const hoja = await abrirHoja(page, 'grabar Velas')
    await tocar(hoja.getByRole('button', { name: 'lunes grabo, miércoles edito, viernes entrego.' }))
    const campo = hoja.getByRole('textbox', { name: 'qué toca cada día' })
    await campo.fill('otra cosa')
    await campo.press('Escape')
    await expect(hoja).toBeVisible()
    await expect(hoja.locator('.hoja-resumen')).toHaveText('lunes grabo, miércoles edito, viernes entrego.')
  })

  test('si la borra, invita a escribirla otra vez', async ({ page }) => {
    let hoja = await abrirHoja(page, 'anotar ideas')
    await tocar(hoja.getByRole('button', { name: 'viernes anoto, martes creo.' }))
    const campo = hoja.getByRole('textbox', { name: 'qué toca cada día' })
    await campo.fill('')
    await campo.press('Enter')
    await expect(hoja.getByRole('button', { name: '+ anota qué toca cada día…' })).toBeVisible()
    await revisarQueSeLee(page)
    await revisarQueSeToca(page)
    await page.keyboard.press('Escape')
    await page.reload()
    hoja = await abrirHoja(page, 'anotar ideas')
    await tocar(hoja.getByRole('button', { name: '+ anota qué toca cada día…' }))
    await page.keyboard.type('viernes anoto.')
    await page.keyboard.press('Enter')
    await expect(hoja.locator('.hoja-resumen')).toHaveText('viernes anoto.')
  })
})
