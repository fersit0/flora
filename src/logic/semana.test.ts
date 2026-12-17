import { describe, expect, it } from 'vitest'
import ejemplo from '../datos/semana-ejemplo.json?raw'
import { textoDeSemana } from './editar'
import { categoriaDe, DIAS, diasDeCategoria, direccionDeLiga, leerSemana, type Semana } from './semana'

function lee(texto: string): Semana {
  const r = leerSemana(texto)
  if (!r.ok) throw new Error(`no se leyó: ${r.motivo}`)
  return r.semana
}

/** El ejemplo como objeto (formato de antes), para descomponerlo a propósito en cada prueba */
function base(): Record<string, any> {
  return JSON.parse(ejemplo)
}

/** Cómo se veía cada bloque en el formato de antes: su color y lo que abría */
function comoSeVeia(d: Record<string, any>) {
  return DIAS.flatMap((dia) =>
    [...(d.dias[dia] ?? [])]
      .sort((x, y) => x.de - y.de)
      .map((b) => ({ dia, de: b.de, nombre: b.nombre, color: b.color, abre: b.abre })),
  )
}

/** Cómo se ve ahora cada bloque: el color y lo que abre le vienen de su categoría */
function comoSeVe(s: Semana) {
  return DIAS.flatMap((dia) =>
    s.dias[dia].map((b) => {
      const c = categoriaDe(s, b.categoria)!
      const abre = c.abre && 'hoja' in c.abre ? { espacio: c.id } : c.abre
      return { dia, de: b.de, nombre: b.nombre, color: c.color, abre }
    }),
  )
}

/** Una semana nueva (formato 2) chiquita, escrita a mano */
function nueva(): Record<string, any> {
  return {
    version: 2,
    titulo: 'prueba',
    horas: { inicio: 8, fin: 20 },
    categorias: [
      { id: 'tejido', nombre: 'tejido', emoji: '🧶', color: 'lavanda', abre: { hoja: 'ideas' }, resumen: 'martes tejo.' },
      { id: 'mio', nombre: 'para mí', emoji: '🌙', color: 'papel', abre: null, resumen: '' },
    ],
    ligas: {},
    dias: {
      lun: [{ de: 9, a: 10, categoria: 'tejido', emoji: '🧶', nombre: 'tejer', nombreLargo: 'tejer', detalle: '' }],
      mar: [{ de: 8, a: 9, categoria: 'mio', emoji: '🌙', nombre: 'leer', nombreLargo: 'leer', detalle: '' }],
    },
    finde: {},
    porCadaCosa: [],
    dormir: '',
  }
}

describe('leer la semana', () => {
  it('lee la semana de ejemplo completa', () => {
    const s = lee(ejemplo)
    expect(s.version).toBe(2)
    expect(s.horas).toEqual({ inicio: 8, fin: 22 })
    for (const dia of DIAS) expect(s.dias[dia].length).toBeGreaterThan(0)
    expect(s.finde.sab.corto).not.toBe('')
    expect(s.finde.dom.corto).not.toBe('')
  })

  it('ordena los bloques de cada día por hora aunque vengan revueltos', () => {
    const d = base()
    d.dias.lun.reverse()
    const horas = lee(JSON.stringify(d)).dias.lun.map((b) => b.de)
    expect(horas).toEqual([...horas].sort((a, b) => a - b))
  })

  it('acepta medias horas', () => {
    const d = base()
    d.dias.lun[5].a = 21.5
    expect(lee(JSON.stringify(d)).dias.lun.at(-1)?.a).toBe(21.5)
  })

  it('rellena lo opcional: nombre largo, detalle y días sin bloques', () => {
    const d = base()
    delete d.dias.lun[0].nombreLargo
    delete d.dias.lun[0].detalle
    delete d.dias.vie
    const s = lee(JSON.stringify(d))
    expect(s.dias.lun[0].nombreLargo).toBe('caminar')
    expect(s.dias.lun[0].detalle).toBe('')
    expect(s.dias.vie).toEqual([])
  })

  it('una semana nueva (con categorías) se lee tal cual', () => {
    const s = lee(JSON.stringify(nueva()))
    expect(s.categorias).toEqual(nueva().categorias)
    expect(s.dias.lun).toEqual(nueva().dias.lun)
    expect(diasDeCategoria(s, 'tejido')).toEqual(['lun'])
  })

  it('lo que se guarda se vuelve a leer idéntico, ya con categorías', () => {
    const s = lee(ejemplo)
    const texto = textoDeSemana(s)
    expect(lee(texto)).toEqual(s)
    const guardado = JSON.parse(texto)
    expect(guardado.version).toBe(2)
    expect(guardado).not.toHaveProperty('espacios')
    expect(Object.keys(guardado.dias.lun[0]).sort()).toEqual(['a', 'categoria', 'de', 'detalle', 'emoji', 'nombre', 'nombreLargo'])
  })
})

describe('una semana de antes (sin categorías) se convierte sin perder nada', () => {
  it('cada bloque se ve igual: el mismo color y abre lo mismo', () => {
    expect(comoSeVe(lee(ejemplo))).toEqual(comoSeVeia(base()))
  })

  it('cada "de qué es" de antes es una categoría, con el nombre y en el orden que ella ya veía', () => {
    const s = lee(ejemplo)
    expect(s.categorias.map((c) => [c.id, c.nombre])).toEqual([
      ['para-mi', 'para mí'],
      ['agencia', 'Agencia Nube'],
      ['comida', 'comida'],
      ['velas', 'Velas Marea'],
      ['cena', 'cena'],
      ['desayuno', 'desayuno'],
      ['planeador', 'crear lo mío · subir videos'],
      ['cafe', 'Café Lirio'],
      ['correo', 'correos'],
      ['ideas', 'ideas'],
      ['pendientes-sueltos', 'pendientes sueltos'],
    ])
  })

  it('los espacios conservan su id (ahí están sus listas), su emoji y su hoja', () => {
    const s = lee(ejemplo)
    expect(categoriaDe(s, 'velas')).toMatchObject({ emoji: '🕯️', color: 'rosa', abre: { hoja: 'cliente' } })
    expect(categoriaDe(s, 'agencia')?.abre).toEqual({ hoja: 'pendientes' })
    expect(categoriaDe(s, 'ideas')?.abre).toEqual({ hoja: 'ideas' })
    expect(categoriaDe(s, 'planeador')).toMatchObject({ emoji: '✨', color: 'vino', abre: { liga: 'planeador' } })
    expect(categoriaDe(s, 'comida')?.abre).toEqual({ comida: 'comida' })
    expect(categoriaDe(s, 'para-mi')).toMatchObject({ emoji: '🚶‍♀️', color: 'papel', abre: null })
  })

  it('la línea "por cada cosa" de cada espacio queda en su categoría', () => {
    const s = lee(ejemplo)
    expect(categoriaDe(s, 'velas')?.resumen).toBe('lunes grabo, miércoles edito, viernes entrego.')
    expect(categoriaDe(s, 'ideas')?.resumen).toBe('viernes anoto, martes creo.')
    expect(categoriaDe(s, 'comida')?.resumen).toBe('')
    expect(s.porCadaCosa).toEqual([])
  })

  it('una línea que no es de ninguna categoría se guarda aparte, para no perderla', () => {
    const d = base()
    const suelta = { color: 'vino', emoji: '🌙', nombre: 'mis noches', texto: 'leo antes de dormir.' }
    d.porCadaCosa.push(suelta)
    const s = lee(JSON.stringify(d))
    expect(s.porCadaCosa).toEqual([suelta])
    expect(lee(textoDeSemana(s)).porCadaCosa).toEqual([suelta])
  })

  it('un espacio que ningún bloque abre también es categoría, con su color', () => {
    const d = base()
    d.espacios.push({ id: 'tejido', nombre: 'tejido', emoji: '🧶', color: 'sol', tipo: 'ideas' })
    expect(categoriaDe(lee(JSON.stringify(d)), 'tejido')).toEqual({
      id: 'tejido',
      nombre: 'tejido',
      emoji: '🧶',
      color: 'sol',
      abre: { hoja: 'ideas' },
      resumen: '',
    })
  })

  it('si el id de una liga ya es de un espacio, la liga toma otro y el espacio se queda con el suyo', () => {
    const d = base()
    d.ligas.ideas = 'https://example.com/ideas'
    d.dias['mié'][4].abre = { liga: 'ideas' }
    const s = lee(JSON.stringify(d))
    expect(categoriaDe(s, 'ideas')?.abre).toEqual({ hoja: 'ideas' })
    expect(categoriaDe(s, 'ideas-2')).toMatchObject({ nombre: 'correos', abre: { liga: 'ideas' } })
    expect(direccionDeLiga(s, categoriaDe(s, 'ideas-2')!.abre)).toBe('https://example.com/ideas')
    expect(lee(textoDeSemana(s))).toEqual(s)
  })

  it('una liga o una comida sin nombre también tiene un id, y se puede guardar', () => {
    const d = base()
    d.dias['mié'][4].abre = { liga: '' }
    d.dias.lun[2].abre = { comida: '' }
    const s = lee(JSON.stringify(d))
    for (const c of s.categorias) expect(c.id).not.toBe('')
    expect(lee(textoDeSemana(s))).toEqual(s)
  })

  it('una liga marcada como por confirmar en cualquiera de sus bloques lo conserva', () => {
    const d = base()
    d.dias.vie[4].abre = { liga: 'planeador', porConfirmar: true }
    expect(categoriaDe(lee(JSON.stringify(d)), 'planeador')?.abre).toEqual({ liga: 'planeador', porConfirmar: true })
  })

  it('si los bloques de una misma cosa tenían colores distintos, todos toman el del primero (sus listas no se separan)', () => {
    const d = base()
    d.dias.vie[2].color = 'sol' // "entrega" era de Velas Marea, en rosa
    const s = lee(JSON.stringify(d))
    expect(categoriaDe(s, 'velas')?.color).toBe('rosa')
    expect(s.dias.vie.find((b) => b.nombre === 'entrega')?.categoria).toBe('velas')
  })
})

describe('pegar datos malos no rompe nada', () => {
  const malos: [string, (d: Record<string, any>) => unknown][] = [
    ['otra versión', (d) => (d.version = 3)],
    ['sin horas', (d) => delete d.horas],
    ['horas al revés', (d) => (d.horas = { inicio: 22, fin: 8 })],
    ['sin días', (d) => delete d.dias],
    ['un color que no existe', (d) => (d.dias.lun[0].color = 'azul')],
    ['un bloque que termina antes de empezar', (d) => (d.dias.lun[0].a = 7)],
    ['un bloque fuera del horario', (d) => (d.dias.lun[5].a = 23)],
    ['dos bloques encimados', (d) => (d.dias.lun[1].a = 15)],
    ['un bloque que abre un espacio que no existe', (d) => (d.dias.lun[1].abre = { espacio: 'otro' })],
    ['un espacio de tipo desconocido', (d) => (d.espacios[0].tipo = 'agenda')],
    ['dos espacios con el mismo id', (d) => (d.espacios[1].id = 'agencia')],
    ['un bloque sin nombre', (d) => delete d.dias.mar[0].nombre],
    ['la versión de ahora sin categorías', (d) => (d.version = 2)],
  ]

  it.each(malos)('rechaza %s', (_, descomponer) => {
    const d = base()
    descomponer(d)
    const r = leerSemana(JSON.stringify(d))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.motivo.length).toBeGreaterThan(0)
  })

  const malasNuevas: [string, (d: Record<string, any>) => unknown][] = [
    ['un bloque de una categoría que no existe', (d) => (d.dias.lun[0].categoria = 'otra')],
    ['un bloque sin categoría', (d) => delete d.dias.lun[0].categoria],
    ['dos categorías con el mismo id', (d) => (d.categorias[1].id = 'tejido')],
    ['una categoría sin id', (d) => (d.categorias[0].id = '')],
    ['una categoría de un color que no existe', (d) => (d.categorias[0].color = 'azul')],
    ['una categoría con un color de la rueda a medias', (d) => (d.categorias[0].color = '#12345')],
    ['una categoría que abre una hoja que no existe', (d) => (d.categorias[0].abre = { hoja: 'agenda' })],
    ['una categoría que no es objeto', (d) => (d.categorias[0] = 'tejido')],
  ]

  it.each(malasNuevas)('rechaza (con categorías) %s', (_, descomponer) => {
    const d = nueva()
    descomponer(d)
    const r = leerSemana(JSON.stringify(d))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.motivo.length).toBeGreaterThan(0)
  })

  it.each(['', 'hola', '{', '[]', 'null', '42', '"texto"'])('rechaza texto que no es una semana: %j', (texto) => {
    expect(leerSemana(texto).ok).toBe(false)
  })
})

describe('un color de la rueda (cualquiera que ella escoja)', () => {
  it('se lee, en minúsculas, y se vuelve a guardar igual', () => {
    const d = nueva()
    d.categorias[0].color = '#3A7BD5'
    const s = lee(JSON.stringify(d))
    expect(s.categorias[0].color).toBe('#3a7bd5')
    expect(lee(textoDeSemana(s))).toEqual(s)
  })

  it('los escogidos nuevos también se leen', () => {
    const d = nueva()
    d.categorias[0].color = 'azul-noche'
    d.categorias[1].color = 'rosa-fuerte'
    const s = lee(JSON.stringify(d))
    expect(s.categorias.slice(0, 2).map((c) => c.color)).toEqual(['azul-noche', 'rosa-fuerte'])
  })
})

describe('lo que va en la hoja de cada categoría', () => {
  it('los días en que toca cada una, de lunes a viernes', () => {
    const s = lee(ejemplo)
    expect(diasDeCategoria(s, 'velas')).toEqual(['lun', 'mié', 'vie'])
    expect(diasDeCategoria(s, 'cafe')).toEqual(['mar', 'jue'])
    expect(diasDeCategoria(s, 'ideas')).toEqual(['vie'])
    expect(diasDeCategoria(s, 'otro')).toEqual([])
  })
})

describe('a dónde lleva cada liga', () => {
  function conLigas(ligas: Record<string, string>): Semana {
    return lee(JSON.stringify({ ...base(), ligas }))
  }

  it('una liga con dirección abre esa dirección: una página, el correo o una app', () => {
    const s = conLigas({ planeador: 'https://example.com/mi-plan', correo: 'message://', agenda: 'mailto:hola@example.com' })
    expect(direccionDeLiga(s, { liga: 'planeador' })).toBe('https://example.com/mi-plan')
    expect(direccionDeLiga(s, { liga: 'correo' })).toBe('message://')
    expect(direccionDeLiga(s, { liga: 'agenda' })).toBe('mailto:hola@example.com')
  })

  it('por confirmar no cambia nada: si tiene dirección, abre', () => {
    const s = conLigas({ planeador: 'https://example.com' })
    expect(direccionDeLiga(s, { liga: 'planeador', porConfirmar: true })).toBe('https://example.com/')
  })

  it('sin dirección, con una que no existe o con espacios nada más, no abre nada', () => {
    const s = conLigas({ planeador: '', correo: '   ' })
    expect(direccionDeLiga(s, { liga: 'planeador' })).toBeNull()
    expect(direccionDeLiga(s, { liga: 'correo' })).toBeNull()
    expect(direccionDeLiga(s, { liga: 'no-existe' })).toBeNull()
  })

  it('lo que no es una dirección, o es peligroso, no abre nada', () => {
    const s = conLigas({
      a: 'mi planeador',
      b: 'javascript:alert(1)',
      c: ' JavaScript:alert(1)',
      d: 'java\tscript:alert(1)',
      e: 'data:text/html,hola',
      f: 'file:///etc/passwd',
    })
    for (const liga of ['a', 'b', 'c', 'd', 'e', 'f']) expect(direccionDeLiga(s, { liga }), liga).toBeNull()
  })

  it('lo que no es liga no tiene dirección', () => {
    const s = conLigas({ planeador: 'https://example.com' })
    expect(direccionDeLiga(s, null)).toBeNull()
    expect(direccionDeLiga(s, { hoja: 'pendientes' })).toBeNull()
    expect(direccionDeLiga(s, { comida: 'cena' })).toBeNull()
  })
})
