// La semana son datos, no código: este archivo lee el texto de la semana
// (el mismo que ella pega) y lo convierte en algo que la pantalla puede dibujar.
// Si el texto no sirve, dice por qué y no rompe nada.
//
// El formato tiene dos versiones:
// - 2, la de ahora: la semana trae sus categorías ("de qué es": nombre, emoji, color, qué abre
//   y la línea de su hoja) y cada bloque dice de cuál es.
// - 1, la de antes: cada bloque traía su color y lo que abría. Se sigue leyendo (su liga de
//   instalación y sus respaldos viejos son así) y se convierte al leerla (ver deAntes.ts).
// Lo que la app guarda siempre es la versión 2.

import { categoriasDeAntes, type AbreDeAntes, type BloqueDeAntes, type EspacioDeAntes } from './deAntes'

export const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie'] as const
export type Dia = (typeof DIAS)[number]

/**
 * Los colores escogidos que puede tener una categoría: cada uno tiene su clase color-… en
 * estilos.css. Van por familias (rosas, amarillos, verdes, azules, oscuros), en el orden en que
 * se enseñan para escoger.
 */
export const COLORES = [
  'rosa', 'rosa-fuerte', 'coral', 'durazno', 'sol',
  'arena', 'pistache', 'salvia', 'menta', 'turquesa',
  'cielo', 'lavanda', 'lila', 'vino', 'azul-noche',
  'chocolate', 'bosque', 'papel', 'rayado',
] as const
export type ColorNombrado = (typeof COLORES)[number]
/** Uno que ella escogió con la rueda: #rrggbb, en minúsculas */
export type ColorLibre = `#${string}`
export type Color = ColorNombrado | ColorLibre

/** Las hojas que puede abrir una categoría */
export const TIPOS_HOJA = ['pendientes', 'cliente', 'ideas'] as const
export type TipoHoja = (typeof TIPOS_HOJA)[number]

/** Qué abre una categoría al tocar uno de sus bloques. `null` = nada. */
export type Abre = null | { hoja: TipoHoja } | { liga: string; porConfirmar?: boolean } | { comida: string }

/** "De qué es" un bloque. Sus bloques toman de aquí su color y lo que abren. */
export interface Categoria {
  /** No cambia nunca. Si abre una hoja, lo que ella escribe ahí se guarda con este id. */
  id: string
  nombre: string
  emoji: string
  color: Color
  abre: Abre
  /** La línea que va bajo el título de su hoja ("lunes grabo, miércoles edito") */
  resumen: string
}

export interface Bloque {
  /** Hora de inicio, en horas (13.5 = 1:30 pm) */
  de: number
  /** Hora de fin */
  a: number
  /** El id de su categoría */
  categoria: string
  emoji: string
  /** El que cabe en la pantalla: máximo dos renglones cortos */
  nombre: string
  nombreLargo: string
  detalle: string
}

export interface TextoFinde {
  corto: string
  largo: string
}

export interface ResumenCosa {
  color: Color
  emoji: string
  nombre: string
  texto: string
}

export interface Semana {
  version: 2
  titulo: string
  horas: { inicio: number; fin: number }
  categorias: Categoria[]
  ligas: Record<string, string>
  dias: Record<Dia, Bloque[]>
  finde: { sab: TextoFinde; dom: TextoFinde }
  /** Líneas "por cada cosa" de una semana de antes que no son de ninguna categoría: se guardan para no perderlas */
  porCadaCosa: ResumenCosa[]
  dormir: string
}

export type Lectura = { ok: true; semana: Semana } | { ok: false; motivo: string }

/** Lee el texto pegado. Nunca lanza error: si no sirve, regresa el motivo. */
export function leerSemana(texto: string): Lectura {
  let datos: unknown
  try {
    datos = JSON.parse(texto)
  } catch {
    return { ok: false, motivo: 'no es texto de datos (JSON)' }
  }
  try {
    return { ok: true, semana: validar(datos) }
  } catch (e) {
    if (e instanceof DatoMalo) return { ok: false, motivo: e.message }
    throw e
  }
}

class DatoMalo extends Error {}

function falla(motivo: string): never {
  throw new DatoMalo(motivo)
}

type Objeto = Record<string, unknown>

function esObjeto(x: unknown): x is Objeto {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

function texto(x: unknown, donde: string, opcional = false): string {
  if (x === undefined && opcional) return ''
  if (typeof x !== 'string') falla(`falta el texto de ${donde}`)
  return x
}

function numero(x: unknown, donde: string): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) falla(`falta la hora de ${donde}`)
  return x
}

function color(x: unknown, donde: string): Color {
  if (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)) return x.toLowerCase() as ColorLibre
  if (!COLORES.includes(x as ColorNombrado)) falla(`el color de ${donde} no existe`)
  return x as ColorNombrado
}

function validar(datos: unknown): Semana {
  if (!esObjeto(datos)) falla('no tiene la forma de una semana')
  if (datos.version !== 1 && datos.version !== 2) falla('no es una versión del formato que conozca')

  const horas = datos.horas
  if (!esObjeto(horas)) falla('faltan las horas del día')
  const inicio = numero(horas.inicio, 'inicio del día')
  const fin = numero(horas.fin, 'fin del día')
  if (!(inicio >= 0 && fin <= 24 && inicio < fin)) falla('las horas del día no tienen sentido')

  const ligas: Record<string, string> = {}
  if (datos.ligas !== undefined) {
    if (!esObjeto(datos.ligas)) falla('las ligas no tienen la forma correcta')
    for (const [clave, valor] of Object.entries(datos.ligas)) ligas[clave] = texto(valor, `la liga ${clave}`)
  }

  const porCadaCosa: ResumenCosa[] = []
  if (datos.porCadaCosa !== undefined) {
    if (!Array.isArray(datos.porCadaCosa)) falla('el resumen por cada cosa no es una lista')
    for (const [i, r] of datos.porCadaCosa.entries()) {
      if (!esObjeto(r)) falla(`el resumen ${i + 1} no tiene la forma correcta`)
      porCadaCosa.push({
        color: color(r.color, `el resumen ${i + 1}`),
        emoji: texto(r.emoji, `el emoji del resumen ${i + 1}`, true),
        nombre: texto(r.nombre, `el nombre del resumen ${i + 1}`),
        texto: texto(r.texto, `el resumen ${i + 1}`),
      })
    }
  }

  let categorias: Categoria[]
  let dias: Record<Dia, Bloque[]>
  let sobran: ResumenCosa[]
  if (datos.version === 1) {
    if (!Array.isArray(datos.espacios)) falla('faltan los espacios')
    const espacios = datos.espacios.map((e, i) => leerEspacio(e, i))
    const ids = new Set(espacios.map((e) => e.id))
    if (ids.size !== espacios.length) falla('hay dos espacios con el mismo id')
    const deAntes = leerDias(datos.dias, inicio, fin, (b, donde) => leerBloqueDeAntes(b, donde, ids))
    ;({ categorias, dias, sobran } = categoriasDeAntes(espacios, deAntes, porCadaCosa))
  } else {
    if (!Array.isArray(datos.categorias)) falla('faltan las categorías')
    categorias = datos.categorias.map((c, i) => leerCategoria(c, i))
    const ids = new Set(categorias.map((c) => c.id))
    if (ids.size !== categorias.length) falla('hay dos categorías con el mismo id')
    dias = leerDias(datos.dias, inicio, fin, (b, donde) => leerBloque(b, donde, ids))
    sobran = porCadaCosa
  }

  const findeCrudo = esObjeto(datos.finde) ? datos.finde : {}
  const finde = {
    sab: leerFinde(findeCrudo.sab, 'sábado'),
    dom: leerFinde(findeCrudo.dom, 'domingo'),
  }

  return {
    version: 2,
    titulo: texto(datos.titulo, 'el título', true),
    horas: { inicio, fin },
    categorias,
    ligas,
    dias,
    finde,
    porCadaCosa: sobran,
    dormir: texto(datos.dormir, 'la hora de dormir', true),
  }
}

/** Los bloques de cada día, ordenados por hora, dentro del horario y sin encimarse */
function leerDias<B extends { de: number; a: number; nombre: string }>(
  crudo: unknown,
  inicio: number,
  fin: number,
  leerUno: (b: unknown, donde: string) => B,
): Record<Dia, B[]> {
  if (!esObjeto(crudo)) falla('faltan los días')
  const dias = {} as Record<Dia, B[]>
  for (const dia of DIAS) {
    const lista = crudo[dia] ?? []
    if (!Array.isArray(lista)) falla(`el ${dia} no es una lista de bloques`)
    const bloques = lista.map((b, i) => leerUno(b, `${dia}, bloque ${i + 1}`))
    bloques.sort((x, y) => x.de - y.de)
    for (const [i, b] of bloques.entries()) {
      if (b.de < inicio || b.a > fin) falla(`el bloque ${b.nombre} del ${dia} se sale del horario`)
      const anterior = bloques[i - 1]
      if (anterior && b.de < anterior.a) falla(`dos bloques se enciman el ${dia}`)
    }
    dias[dia] = bloques
  }
  return dias
}

/** Lo que tienen todos los bloques, de la versión que sean */
function leerHorasYTextos(b: Objeto, donde: string) {
  const de = numero(b.de, `el ${donde}`)
  const a = numero(b.a, `el ${donde}`)
  if (!(de < a)) falla(`el ${donde} termina antes de empezar`)
  const nombre = texto(b.nombre, `el nombre del ${donde}`)
  return {
    de,
    a,
    emoji: texto(b.emoji, `el emoji del ${donde}`, true),
    nombre,
    nombreLargo: texto(b.nombreLargo, `el nombre largo del ${donde}`, true) || nombre,
    detalle: texto(b.detalle, `el detalle del ${donde}`, true),
  }
}

function leerBloque(b: unknown, donde: string, categorias: Set<string>): Bloque {
  if (!esObjeto(b)) falla(`el ${donde} no tiene la forma correcta`)
  const { de, a, emoji, nombre, nombreLargo, detalle } = leerHorasYTextos(b, donde)
  const categoria = texto(b.categoria, `la categoría del ${donde}`)
  if (!categorias.has(categoria)) falla(`el ${donde} es de una categoría que no existe`)
  return { de, a, categoria, emoji, nombre, nombreLargo, detalle }
}

function leerCategoria(c: unknown, i: number): Categoria {
  const donde = `la categoría ${i + 1}`
  if (!esObjeto(c)) falla(`${donde} no tiene la forma correcta`)
  const id = texto(c.id, `el id de ${donde}`)
  if (!id) falla(`${donde} no tiene id`)
  return {
    id,
    nombre: texto(c.nombre, `el nombre de ${donde}`),
    emoji: texto(c.emoji, `el emoji de ${donde}`, true),
    color: color(c.color, donde),
    abre: leerAbre(c.abre, donde),
    resumen: texto(c.resumen, `la línea de ${donde}`, true),
  }
}

function leerAbre(x: unknown, donde: string): Abre {
  if (x === null || x === undefined) return null
  if (!esObjeto(x)) falla(`lo que abre ${donde} no tiene la forma correcta`)
  if (typeof x.hoja === 'string') {
    if (!TIPOS_HOJA.includes(x.hoja as TipoHoja)) falla(`${donde} abre una hoja que no existe`)
    return { hoja: x.hoja as TipoHoja }
  }
  if (typeof x.liga === 'string') return x.porConfirmar === true ? { liga: x.liga, porConfirmar: true } : { liga: x.liga }
  if (typeof x.comida === 'string') return { comida: x.comida }
  // Un objeto vacío o desconocido: no abre nada
  return null
}

/* ── La versión 1 (la de antes) ── */

function leerEspacio(e: unknown, i: number): EspacioDeAntes {
  const donde = `el espacio ${i + 1}`
  if (!esObjeto(e)) falla(`${donde} no tiene la forma correcta`)
  const tipo = e.tipo
  if (!TIPOS_HOJA.includes(tipo as TipoHoja)) falla(`${donde} tiene un tipo que no existe`)
  const id = texto(e.id, `el id de ${donde}`)
  if (!id) falla(`${donde} no tiene id`)
  return {
    id,
    nombre: texto(e.nombre, `el nombre de ${donde}`),
    emoji: texto(e.emoji, `el emoji de ${donde}`, true),
    color: color(e.color, donde),
    tipo: tipo as TipoHoja,
  }
}

function leerBloqueDeAntes(b: unknown, donde: string, espacios: Set<string>): BloqueDeAntes {
  if (!esObjeto(b)) falla(`el ${donde} no tiene la forma correcta`)
  const { de, a, emoji, nombre, nombreLargo, detalle } = leerHorasYTextos(b, donde)
  return { de, a, color: color(b.color, `el ${donde}`), emoji, nombre, nombreLargo, detalle, abre: leerAbreDeAntes(b.abre, donde, espacios) }
}

function leerAbreDeAntes(x: unknown, donde: string, espacios: Set<string>): AbreDeAntes {
  if (x === null || x === undefined) return null
  if (!esObjeto(x)) falla(`lo que abre el ${donde} no tiene la forma correcta`)
  if (typeof x.espacio === 'string') {
    if (!espacios.has(x.espacio)) falla(`el ${donde} abre un espacio que no existe`)
    return { espacio: x.espacio }
  }
  if (typeof x.liga === 'string') {
    return x.porConfirmar === true ? { liga: x.liga, porConfirmar: true } : { liga: x.liga }
  }
  if (typeof x.comida === 'string') return { comida: x.comida }
  // Un objeto vacío o desconocido: el bloque no abre nada
  return null
}

function leerFinde(x: unknown, dia: string): TextoFinde {
  if (x === undefined) return { corto: '', largo: '' }
  if (!esObjeto(x)) falla(`el ${dia} no tiene la forma correcta`)
  const corto = texto(x.corto, `el ${dia}`, true)
  return { corto, largo: texto(x.largo, `el ${dia}`, true) || corto }
}

/* ── Para dibujar ── */

/** La categoría con ese id */
export function categoriaDe(semana: Semana, id: string): Categoria | undefined {
  return semana.categorias.find((c) => c.id === id)
}

/** Los días en que hay algún bloque de esa categoría, en orden de lunes a viernes. */
export function diasDeCategoria(semana: Semana, id: string): Dia[] {
  return DIAS.filter((dia) => semana.dias[dia].some((b) => b.categoria === id))
}

/** Direcciones que nunca se abren: no llevan a ninguna página ni app, y pueden ser peligrosas */
const NO_SE_ABREN = ['javascript:', 'data:', 'vbscript:', 'file:', 'blob:', 'about:']

/** La dirección, si el texto es una que se puede abrir (una página o una app); si no, `null`. */
export function direccionValida(valor: string): string | null {
  const limpio = valor.trim()
  if (!limpio) return null
  try {
    const url = new URL(limpio)
    return NO_SE_ABREN.includes(url.protocol) ? null : url.href
  } catch {
    return null
  }
}

/**
 * La dirección que abre una categoría con liga (una página, o una app como "message://"),
 * o `null` si no abre nada: la liga no existe, está vacía o no es una dirección.
 * Un bloque sin dirección no es botón: nunca un botón que no hace nada.
 */
export function direccionDeLiga(semana: Semana, abre: Abre): string | null {
  if (abre === null || !('liga' in abre)) return null
  return direccionValida(semana.ligas[abre.liga] ?? '')
}
