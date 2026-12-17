// Sus categorías ("de qué es" cada bloque): agregar nuevas y cambiar su nombre, emoji, color,
// qué abren, su liga y la línea de su hoja. Todo son funciones que reciben la semana y regresan
// la nueva; guardar es aparte. El id de una categoría nunca cambia: lo que ella escribió en su
// hoja se guarda con ese id, así que cambiar lo demás no mueve sus listas.

import { direccionValida, type Abre, type Categoria, type Color, type ColorNombrado, type Semana, type TipoHoja } from './semana'

/** Las opciones de "qué abre": una de sus hojas, una liga o nada */
export type QueAbre = TipoHoja | 'liga' | 'nada'

export const OPCIONES_QUE_ABRE: { que: QueAbre; texto: string }[] = [
  { que: 'pendientes', texto: 'pendientes' },
  { que: 'cliente', texto: 'pendientes y contenidos' },
  { que: 'ideas', texto: 'ideas' },
  { que: 'liga', texto: 'una liga' },
  { que: 'nada', texto: 'nada' },
]

/** Lo que ella escoge de una categoría */
export interface DatosCategoria {
  nombre: string
  emoji: string
  color: Color
  que: QueAbre
}

export type ResultadoSemana = { ok: true; semana: Semana } | { ok: false; motivo: string }

/** Qué abre una categoría, como una de las opciones (las comidas son aparte: no se cambian) */
export function queAbre(c: Categoria): QueAbre | 'comida' {
  if (c.abre === null) return 'nada'
  if ('hoja' in c.abre) return c.abre.hoja
  if ('liga' in c.abre) return 'liga'
  return 'comida'
}

/** Cuántos bloques de su semana son de esa categoría */
export function usosDeCategoria(semana: Semana, id: string): number {
  return Object.values(semana.dias).reduce((n, bloques) => n + bloques.filter((b) => b.categoria === id).length, 0)
}

/** Para comparar nombres: sin acentos, sin mayúsculas y sin espacios de sobra */
function sencillo(texto: string): string {
  return texto.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Si el nombre no sirve, por qué; si sirve, `null` */
function revisarNombre(semana: Semana, nombre: string, id: string | null): string | null {
  if (!nombre.trim()) return 'ponle un nombre.'
  const otra = semana.categorias.find((c) => c.id !== id && sencillo(c.nombre) === sencillo(nombre))
  return otra ? `ya tienes una que se llama «${otra.nombre}».` : null
}

/** Lo que abre una categoría con esa opción. Una liga conserva su clave (y su dirección) si ya era liga. */
function abreDe(que: QueAbre, antes: Abre, id: string): Abre {
  if (que === 'nada') return null
  if (que === 'liga') return antes !== null && 'liga' in antes ? antes : { liga: id }
  return { hoja: que }
}

export function agregarCategoria(semana: Semana, datos: DatosCategoria, id: string): ResultadoSemana {
  const motivo = revisarNombre(semana, datos.nombre, null)
  if (motivo) return { ok: false, motivo }
  let libre = id
  for (let n = 2; semana.categorias.some((c) => c.id === libre); n++) libre = `${id}-${n}`
  const nueva: Categoria = {
    id: libre,
    nombre: datos.nombre.trim(),
    emoji: datos.emoji.trim(),
    color: datos.color,
    abre: abreDe(datos.que, null, libre),
    resumen: '',
  }
  return { ok: true, semana: { ...semana, categorias: [...semana.categorias, nueva] } }
}

/** Cambia lo que ella haya tocado. Las comidas siguen siendo comidas. */
export function cambiarCategoria(semana: Semana, id: string, cambio: Partial<DatosCategoria>): ResultadoSemana {
  const antes = semana.categorias.find((c) => c.id === id)
  if (!antes) return { ok: false, motivo: 'esa categoría ya no está.' }
  // El nombre solo se revisa si lo cambió (dos de antes podían llamarse igual)
  if (cambio.nombre !== undefined && cambio.nombre.trim() !== antes.nombre) {
    const motivo = revisarNombre(semana, cambio.nombre, id)
    if (motivo) return { ok: false, motivo }
  }
  const esComida = queAbre(antes) === 'comida'
  const despues: Categoria = {
    ...antes,
    nombre: cambio.nombre !== undefined ? cambio.nombre.trim() : antes.nombre,
    emoji: cambio.emoji !== undefined ? cambio.emoji.trim() : antes.emoji,
    color: cambio.color ?? antes.color,
    abre: cambio.que !== undefined && !esComida && cambio.que !== queAbre(antes) ? abreDe(cambio.que, antes.abre, id) : antes.abre,
  }
  return { ok: true, semana: { ...semana, categorias: semana.categorias.map((c) => (c.id === id ? despues : c)) } }
}

/** Solo se borra si ningún bloque la usa (y si no es la única) */
export function borrarCategoria(semana: Semana, id: string): ResultadoSemana {
  if (usosDeCategoria(semana, id) > 0) return { ok: false, motivo: 'todavía la usan tus bloques.' }
  if (semana.categorias.length <= 1) return { ok: false, motivo: 'es la única que tienes.' }
  return { ok: true, semana: { ...semana, categorias: semana.categorias.filter((c) => c.id !== id) } }
}

/** La línea bajo el título de su hoja: un solo renglón, sin espacios de sobra. Vacía, se quita. */
export function cambiarResumen(semana: Semana, id: string, texto: string): Semana {
  const limpio = texto.replace(/\s*\n\s*/g, ' ').trim()
  return { ...semana, categorias: semana.categorias.map((c) => (c.id === id ? { ...c, resumen: limpio } : c)) }
}

/** Pone la liga de una categoría que abre una liga. Vacía, la quita (sus bloques dejan de abrir algo). */
export function ponerLiga(semana: Semana, id: string, valor: string): ResultadoSemana {
  const c = semana.categorias.find((x) => x.id === id)
  if (!c || c.abre === null || !('liga' in c.abre)) return { ok: false, motivo: 'esa categoría no abre una liga.' }
  const limpio = valor.trim()
  if (limpio && !direccionValida(limpio)) return { ok: false, motivo: 'esa liga no la pude leer.' }
  return { ok: true, semana: { ...semana, ligas: { ...semana.ligas, [c.abre.liga]: limpio } } }
}

/** Para una categoría nueva: el primero que nadie usa todavía (primero los claros, luego los oscuros) */
const PARA_NUEVAS: ColorNombrado[] = [
  'lavanda', 'cielo', 'durazno', 'menta', 'lila', 'turquesa', 'coral', 'salvia', 'arena', 'rosa-fuerte',
  'rosa', 'pistache', 'sol', 'vino', 'azul-noche', 'bosque', 'chocolate',
]

export function colorParaNueva(semana: Semana): ColorNombrado {
  return PARA_NUEVAS.find((color) => !semana.categorias.some((c) => c.color === color)) ?? PARA_NUEVAS[0]
}
