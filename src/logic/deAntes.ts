// Las semanas de antes (versión 1 del formato) no tenían categorías: cada bloque traía su color
// y lo que abría (un espacio, una liga, una comida o nada), y "de qué es" se sacaba de ahí.
// Aquí se convierten: cada "de qué es" de antes es una categoría, con el mismo nombre, color,
// emoji y lugar que ella ya veía. Los espacios conservan su id, que es donde están guardadas
// sus listas: nada de lo que escribió se mueve.

import type { Bloque, Categoria, Color, Dia, ResumenCosa, TipoHoja } from './semana'

export interface EspacioDeAntes {
  id: string
  nombre: string
  emoji: string
  color: Color
  tipo: TipoHoja
}

export type AbreDeAntes = null | { espacio: string } | { liga: string; porConfirmar?: boolean } | { comida: string }

export interface BloqueDeAntes extends Omit<Bloque, 'categoria'> {
  color: Color
  abre: AbreDeAntes
}

/** Así se llamaban los bloques que no abren nada, según su color */
const NOMBRE_DE_COLOR: Partial<Record<Color, string>> = { papel: 'para mí', rayado: 'pendientes sueltos' }
const ID_DE_COLOR: Partial<Record<Color, string>> = { papel: 'para-mi', rayado: 'pendientes-sueltos' }

type Grupo =
  | { de: 'espacio'; espacio: EspacioDeAntes; bloques: BloqueDeAntes[] }
  | { de: 'liga'; valor: string; bloques: BloqueDeAntes[] }
  | { de: 'comida'; valor: string; bloques: BloqueDeAntes[] }
  | { de: 'nada'; color: Color; bloques: BloqueDeAntes[] }

/** Qué "de qué es" tenía un bloque: los bloques con la misma clave eran de lo mismo */
function claveDe(b: BloqueDeAntes): string {
  if (!b.abre) return `nada:${b.color}`
  if ('espacio' in b.abre) return `espacio:${b.abre.espacio}`
  if ('liga' in b.abre) return `liga:${b.abre.liga}`
  return `comida:${b.abre.comida}`
}

/**
 * Convierte los bloques de una semana de antes. `dias` viene en orden, de lunes a viernes, y
 * cada día con sus bloques ordenados por hora. Las categorías salen en el orden en que aparecen,
 * igual que antes en "de qué es". Cada línea "por cada cosa" se queda en la categoría con el
 * mismo nombre; las que no son de ninguna se regresan aparte, para no perderlas.
 */
export function categoriasDeAntes(
  espacios: EspacioDeAntes[],
  dias: Record<Dia, BloqueDeAntes[]>,
  porCadaCosa: ResumenCosa[],
): { categorias: Categoria[]; dias: Record<Dia, Bloque[]>; sobran: ResumenCosa[] } {
  const orden = Object.keys(dias) as Dia[]

  const grupos = new Map<string, Grupo>()
  for (const dia of orden) {
    for (const b of dias[dia]) {
      const clave = claveDe(b)
      const grupo = grupos.get(clave)
      if (grupo) grupo.bloques.push(b)
      else if (!b.abre) grupos.set(clave, { de: 'nada', color: b.color, bloques: [b] })
      else if ('espacio' in b.abre) {
        const espacio = espacios.find((e) => e.id === (b.abre as { espacio: string }).espacio)!
        grupos.set(clave, { de: 'espacio', espacio, bloques: [b] })
      } else if ('liga' in b.abre) grupos.set(clave, { de: 'liga', valor: b.abre.liga, bloques: [b] })
      else grupos.set(clave, { de: 'comida', valor: b.abre.comida, bloques: [b] })
    }
  }
  // Los espacios que ningún bloque abre también son categorías: sus listas siguen ahí
  for (const espacio of espacios) {
    if (!grupos.has(`espacio:${espacio.id}`)) grupos.set(`espacio:${espacio.id}`, { de: 'espacio', espacio, bloques: [] })
  }

  // Los espacios ya tienen su id; las demás toman uno libre
  const usados = new Set(espacios.map((e) => e.id))
  function idLibre(base: string): string {
    let id = base
    for (let n = 2; usados.has(id); n++) id = `${base}-${n}`
    usados.add(id)
    return id
  }

  const idDe = new Map<string, string>()
  const categorias: Categoria[] = []
  for (const [clave, g] of grupos) {
    const primero = g.bloques[0]
    const nombres = [...new Set(g.bloques.map((b) => b.nombre))].join(' · ')
    let c: Categoria
    if (g.de === 'espacio') {
      const e = g.espacio
      c = { id: e.id, nombre: e.nombre, emoji: e.emoji, color: primero?.color ?? e.color, abre: { hoja: e.tipo }, resumen: '' }
    } else if (g.de === 'liga') {
      const porConfirmar = g.bloques.some((b) => b.abre && 'liga' in b.abre && b.abre.porConfirmar)
      c = {
        id: idLibre(g.valor.trim() || 'liga'),
        nombre: nombres,
        emoji: primero.emoji,
        color: primero.color,
        abre: porConfirmar ? { liga: g.valor, porConfirmar } : { liga: g.valor },
        resumen: '',
      }
    } else if (g.de === 'comida') {
      const id = idLibre(g.valor.trim() || 'comida')
      c = { id, nombre: g.valor, emoji: primero.emoji, color: primero.color, abre: { comida: g.valor }, resumen: '' }
    } else {
      const id = idLibre(ID_DE_COLOR[g.color] ?? `nada-${g.color}`)
      c = { id, nombre: NOMBRE_DE_COLOR[g.color] ?? nombres, emoji: primero.emoji, color: g.color, abre: null, resumen: '' }
    }
    idDe.set(clave, c.id)
    categorias.push(c)
  }

  // Cada línea "por cada cosa" va con la categoría del mismo nombre: primero las que abren
  // una hoja (ahí es donde se ve), luego las demás
  const sobran = [...porCadaCosa]
  const conHoja = (c: Categoria) => c.abre !== null && 'hoja' in c.abre
  for (const c of [...categorias.filter(conHoja), ...categorias.filter((c) => !conHoja(c))]) {
    const i = sobran.findIndex((r) => r.nombre === c.nombre)
    if (i === -1) continue
    c.resumen = sobran[i].texto
    sobran.splice(i, 1)
  }

  const nuevos = {} as Record<Dia, Bloque[]>
  for (const dia of orden) {
    nuevos[dia] = dias[dia].map((b) => ({
      de: b.de,
      a: b.a,
      categoria: idDe.get(claveDe(b))!,
      emoji: b.emoji,
      nombre: b.nombre,
      nombreLargo: b.nombreLargo,
      detalle: b.detalle,
    }))
  }
  return { categorias, dias: nuevos, sobran }
}
