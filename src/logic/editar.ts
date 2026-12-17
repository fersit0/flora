// Editar su semana desde la app: cambiar, agregar y borrar bloques, y el texto de sábado y domingo.
// Todo son funciones que reciben la semana y regresan la nueva; guardar es aparte.
// El color y lo que abre un bloque salen de su categoría (ver categorias.ts).

import { type Bloque, type Dia, type Semana, type TextoFinde } from './semana'

/** Dónde está un bloque: su día y su lugar en ese día (ordenados por hora) */
export interface Lugar {
  dia: Dia
  indice: number
}

/** Lo que ella puede cambiar de un bloque */
export interface Cambio {
  nombre: string
  emoji: string
  detalle: string
  /** El id de su categoría */
  categoria: string
  dia: Dia
  de: number
  a: number
}

export type Resultado = { ok: true; semana: Semana; lugar: Lugar } | { ok: false; motivo: string }

/** Cómo se escribe una hora en el editor: 8, 8:30 … 12, 1, 1:30 (como en su horario) */
export function horaTexto(h: number): string {
  const entera = Math.floor(h)
  const doce = entera % 12 === 0 ? 12 : entera % 12
  return h % 1 ? `${doce}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}` : String(doce)
}

/** Las horas que se pueden escoger, cada media hora, del inicio al fin de su horario */
export function horasPosibles(semana: Semana): number[] {
  const horas: number[] = []
  for (let h = semana.horas.inicio; h <= semana.horas.fin; h += 0.5) horas.push(h)
  return horas
}

function ordenar(bloques: Bloque[]): Bloque[] {
  return [...bloques].sort((x, y) => x.de - y.de)
}

/**
 * Cambia un bloque (o agrega uno nuevo si `lugar` es null). Si algo no queda bien,
 * dice por qué en una frase y no cambia nada.
 */
export function ponerBloque(semana: Semana, lugar: Lugar | null, cambio: Cambio): Resultado {
  const nombre = cambio.nombre.trim()
  if (!nombre) return { ok: false, motivo: 'ponle un nombre.' }
  if (!(cambio.a > cambio.de)) return { ok: false, motivo: 'la hora en que acaba va después de la que empieza.' }
  const { inicio, fin } = semana.horas
  if (cambio.de < inicio || cambio.a > fin) {
    return { ok: false, motivo: `tu horario va de ${horaTexto(inicio)} a ${horaTexto(fin)}.` }
  }
  if (!semana.categorias.some((c) => c.id === cambio.categoria)) return { ok: false, motivo: 'escoge de qué es.' }

  const antes = lugar ? semana.dias[lugar.dia][lugar.indice] : null
  const otros = semana.dias[cambio.dia].filter((b) => b !== antes)
  const encima = otros.find((b) => cambio.de < b.a && b.de < cambio.a)
  if (encima) return { ok: false, motivo: `se encima con «${encima.nombre}».` }

  const bloque: Bloque = {
    de: cambio.de,
    a: cambio.a,
    categoria: cambio.categoria,
    emoji: cambio.emoji.trim(),
    nombre,
    // El nombre largo se queda si ella no cambió el nombre
    nombreLargo: antes && antes.nombre === nombre ? antes.nombreLargo : nombre,
    detalle: cambio.detalle.trim(),
  }
  const dias = { ...semana.dias }
  if (lugar) dias[lugar.dia] = dias[lugar.dia].filter((b) => b !== antes)
  dias[cambio.dia] = ordenar([...dias[cambio.dia], bloque])
  return {
    ok: true,
    semana: { ...semana, dias },
    lugar: { dia: cambio.dia, indice: dias[cambio.dia].indexOf(bloque) },
  }
}

export function borrarBloque(semana: Semana, lugar: Lugar): Semana {
  return { ...semana, dias: { ...semana.dias, [lugar.dia]: semana.dias[lugar.dia].filter((_, i) => i !== lugar.indice) } }
}

export function cambiarFinde(semana: Semana, dia: 'sab' | 'dom', texto: TextoFinde): Semana {
  return { ...semana, finde: { ...semana.finde, [dia]: texto } }
}

/**
 * Los huecos de un día donde se puede agregar un bloque, partidos en pedazos de una hora
 * como mucho (empiezan en la hora o donde acaba el bloque de antes). `hasta` es dónde acaba
 * el hueco: un bloque nuevo dura una hora, o menos si no cabe.
 */
export function huecos(semana: Semana, dia: Dia): { de: number; a: number; hasta: number }[] {
  const { inicio, fin } = semana.horas
  const pedazos: { de: number; a: number; hasta: number }[] = []
  let desde = inicio
  for (const b of [...semana.dias[dia], { de: fin, a: fin }]) {
    for (let de = desde; de < b.de; ) {
      const a = Math.min(Math.floor(de) + 1, b.de)
      pedazos.push({ de, a, hasta: b.de })
      de = a
    }
    desde = Math.max(desde, b.a)
  }
  return pedazos
}

/** Convierte la semana en el texto que se guarda (el mismo formato que se pega) */
export function textoDeSemana(semana: Semana): string {
  return JSON.stringify(semana, null, 1)
}
