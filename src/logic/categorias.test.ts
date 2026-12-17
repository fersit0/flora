import { describe, expect, it } from 'vitest'
import { semanaDeEjemplo } from '../datos/ejemplo'
import {
  agregarCategoria,
  borrarCategoria,
  cambiarCategoria,
  cambiarResumen,
  colorParaNueva,
  ponerLiga,
  queAbre,
  usosDeCategoria,
  type DatosCategoria,
  type ResultadoSemana,
} from './categorias'
import { textoDeSemana } from './editar'
import { categoriaDe, COLORES, direccionDeLiga, leerSemana, type Semana } from './semana'

const semana = semanaDeEjemplo()
const TEJIDO: DatosCategoria = { nombre: 'tejido', emoji: '🧶', color: 'lavanda', que: 'ideas' }

function ok(r: ResultadoSemana): Semana {
  if (!r.ok) throw new Error(r.motivo)
  return r.semana
}

/** Lo que sale siempre se puede guardar y volver a leer idéntico */
function seGuarda(s: Semana) {
  const r = leerSemana(textoDeSemana(s))
  expect(r.ok && r.semana).toEqual(s)
}

describe('qué abre cada categoría', () => {
  it('en las palabras de las opciones', () => {
    const que = (id: string) => queAbre(categoriaDe(semana, id)!)
    expect(['agencia', 'velas', 'ideas', 'planeador', 'para-mi', 'cena'].map(que)).toEqual([
      'pendientes',
      'cliente',
      'ideas',
      'liga',
      'nada',
      'comida',
    ])
  })
})

describe('agregar una categoría', () => {
  it('va al final, con lo que ella escogió', () => {
    const s = ok(agregarCategoria(semana, { ...TEJIDO, nombre: ' tejido ', emoji: ' 🧶 ' }, 'c1'))
    expect(s.categorias.at(-1)).toEqual({ id: 'c1', nombre: 'tejido', emoji: '🧶', color: 'lavanda', abre: { hoja: 'ideas' }, resumen: '' })
    expect(s.categorias.slice(0, -1)).toEqual(semana.categorias)
    seGuarda(s)
  })

  it('una liga nueva usa su id como clave', () => {
    const s = ok(agregarCategoria(semana, { ...TEJIDO, que: 'liga' }, 'c2'))
    expect(categoriaDe(s, 'c2')?.abre).toEqual({ liga: 'c2' })
  })

  it('sin nombre, o con el de otra (sin importar acentos ni mayúsculas), lo dice y no la agrega', () => {
    expect(agregarCategoria(semana, { ...TEJIDO, nombre: '  ' }, 'c3')).toEqual({ ok: false, motivo: 'ponle un nombre.' })
    expect(agregarCategoria(semana, { ...TEJIDO, nombre: 'cafe LIRIO' }, 'c3')).toEqual({
      ok: false,
      motivo: 'ya tienes una que se llama «Café Lirio».',
    })
  })

  it('si el id ya existe, no pisa a la otra', () => {
    const s = ok(agregarCategoria(semana, TEJIDO, 'velas'))
    expect(categoriaDe(s, 'velas')?.nombre).toBe('Velas Marea')
    expect(new Set(s.categorias.map((c) => c.id)).size).toBe(s.categorias.length)
    seGuarda(s)
  })
})

describe('cambiar una categoría', () => {
  it('el nombre, el emoji y el color; sus bloques siguen siendo suyos', () => {
    const s = ok(cambiarCategoria(semana, 'velas', { nombre: ' Velas del Mar ', emoji: '🌊', color: 'cielo' }))
    expect(categoriaDe(s, 'velas')).toEqual({ ...categoriaDe(semana, 'velas'), nombre: 'Velas del Mar', emoji: '🌊', color: 'cielo' })
    expect(s.dias).toBe(semana.dias)
    seGuarda(s)
  })

  it('qué abre: otra hoja, una liga o nada; su id (donde están sus listas) no cambia', () => {
    let s = ok(cambiarCategoria(semana, 'agencia', { que: 'cliente' }))
    expect(categoriaDe(s, 'agencia')?.abre).toEqual({ hoja: 'cliente' })
    s = ok(cambiarCategoria(s, 'agencia', { que: 'nada' }))
    expect(categoriaDe(s, 'agencia')?.abre).toBeNull()
    s = ok(cambiarCategoria(s, 'agencia', { que: 'liga' }))
    expect(categoriaDe(s, 'agencia')?.abre).toEqual({ liga: 'agencia' })
    expect(s.categorias.map((c) => c.id)).toEqual(semana.categorias.map((c) => c.id))
    seGuarda(s)
  })

  it('una liga que sigue siendo liga conserva su dirección, y si deja de serlo y regresa, la recupera', () => {
    const direccion = (s: Semana) => direccionDeLiga(s, categoriaDe(s, 'planeador')!.abre)
    let s = ok(cambiarCategoria(semana, 'planeador', { nombre: 'mi planeador', que: 'liga' }))
    expect(direccion(s)).toBe('https://example.com/')
    s = ok(cambiarCategoria(s, 'planeador', { que: 'nada' }))
    expect(direccion(s)).toBeNull()
    s = ok(cambiarCategoria(s, 'planeador', { que: 'liga' }))
    expect(direccion(s)).toBe('https://example.com/')
  })

  it('las comidas siguen siendo comidas', () => {
    const s = ok(cambiarCategoria(semana, 'cena', { que: 'pendientes', color: 'durazno' }))
    expect(categoriaDe(s, 'cena')).toMatchObject({ abre: { comida: 'cena' }, color: 'durazno' })
  })

  it('el nombre vacío o el de otra lo dice y no cambia nada; el suyo con otras mayúsculas, sí', () => {
    expect(cambiarCategoria(semana, 'velas', { nombre: '' })).toEqual({ ok: false, motivo: 'ponle un nombre.' })
    expect(cambiarCategoria(semana, 'velas', { nombre: 'agencia nube' })).toEqual({
      ok: false,
      motivo: 'ya tienes una que se llama «Agencia Nube».',
    })
    expect(categoriaDe(ok(cambiarCategoria(semana, 'velas', { nombre: 'velas marea' })), 'velas')?.nombre).toBe('velas marea')
  })

  it('si dos ya se llamaban igual, se puede cambiar lo demás sin tocar el nombre', () => {
    const repetida: Semana = { ...semana, categorias: [...semana.categorias, { ...categoriaDe(semana, 'velas')!, id: 'otra' }] }
    expect(cambiarCategoria(repetida, 'otra', { color: 'menta' }).ok).toBe(true)
  })

  it('una que no existe, no', () => {
    expect(cambiarCategoria(semana, 'no-existe', { color: 'menta' }).ok).toBe(false)
  })
})

describe('borrar una categoría', () => {
  it('cuántos bloques la usan', () => {
    expect(usosDeCategoria(semana, 'velas')).toBe(3)
    expect(usosDeCategoria(semana, 'no-existe')).toBe(0)
  })

  it('si algún bloque la usa, no se borra', () => {
    expect(borrarCategoria(semana, 'velas')).toEqual({ ok: false, motivo: 'todavía la usan tus bloques.' })
  })

  it('si ninguno la usa, se va y lo demás se queda igual', () => {
    const conTejido = ok(agregarCategoria(semana, TEJIDO, 'c1'))
    expect(ok(borrarCategoria(conTejido, 'c1'))).toEqual(semana)
  })

  it('la única que queda, no', () => {
    const sola: Semana = { ...semana, categorias: [categoriaDe(semana, 'velas')!], dias: { lun: [], mar: [], mié: [], jue: [], vie: [] } }
    expect(borrarCategoria(sola, 'velas')).toEqual({ ok: false, motivo: 'es la única que tienes.' })
  })
})

describe('la línea de cada hoja', () => {
  it('se cambia, sin espacios de sobra ni saltos de renglón', () => {
    const s = cambiarResumen(semana, 'velas', '  lunes grabo,\n viernes entrego.  ')
    expect(categoriaDe(s, 'velas')?.resumen).toBe('lunes grabo, viernes entrego.')
    expect(categoriaDe(s, 'cafe')).toBe(categoriaDe(semana, 'cafe'))
    seGuarda(s)
  })

  it('vacía, se quita', () => {
    expect(categoriaDe(cambiarResumen(semana, 'velas', '   '), 'velas')?.resumen).toBe('')
  })
})

describe('la liga de una categoría', () => {
  it('se pega y sus bloques la abren', () => {
    const s = ok(ponerLiga(semana, 'planeador', ' https://example.com/mi-plan '))
    expect(direccionDeLiga(s, categoriaDe(s, 'planeador')!.abre)).toBe('https://example.com/mi-plan')
    seGuarda(s)
  })

  it('vacía, la quita', () => {
    const s = ok(ponerLiga(semana, 'planeador', ''))
    expect(direccionDeLiga(s, categoriaDe(s, 'planeador')!.abre)).toBeNull()
  })

  it('lo que no es una liga lo dice y no cambia nada', () => {
    expect(ponerLiga(semana, 'planeador', 'mi planeador')).toEqual({ ok: false, motivo: 'esa liga no la pude leer.' })
    expect(ponerLiga(semana, 'velas', 'https://example.com').ok).toBe(false)
  })
})

describe('un color de la rueda', () => {
  it('una categoría se puede cambiar a cualquier color, y se guarda', () => {
    const s = ok(cambiarCategoria(semana, 'velas', { color: '#3a7bd5' }))
    expect(categoriaDe(s, 'velas')?.color).toBe('#3a7bd5')
    seGuarda(s)
  })

  it('una nueva puede empezar con uno', () => {
    const s = ok(agregarCategoria(semana, { ...TEJIDO, color: '#ffb3c7' }, 'tejido-2'))
    expect(s.categorias.at(-1)?.color).toBe('#ffb3c7')
    seGuarda(s)
  })
})

describe('el color de una categoría nueva', () => {
  it('el primero de los nuevos que nadie usa todavía', () => {
    expect(colorParaNueva(semana)).toBe('lavanda')
    const conLavanda = ok(agregarCategoria(semana, TEJIDO, 'c1'))
    expect(colorParaNueva(conLavanda)).toBe('cielo')
  })

  it('si ya se usan todos, uno de todos modos', () => {
    const todos: Semana = {
      ...semana,
      categorias: COLORES.map((color, i) => ({ ...categoriaDe(semana, 'velas')!, id: `c${i}`, color })),
    }
    expect(COLORES).toContain(colorParaNueva(todos))
  })
})
