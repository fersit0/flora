// La línea bajo el título de una hoja ("lunes grabo, miércoles edito, viernes entrego").
// Se toca para cambiarla, igual que un pendiente: Enter o tocar fuera la guarda y Escape la deja
// como estaba. Si no tiene, invita a escribirla. Si se va a otra app a media edición, se guarda.

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useAlIrse } from './Renglon'

const INVITA = '+ anota qué toca cada día…'

/** El campo crece con lo que lleva escrito: se ve completo, sin barrita para deslizar */
function crecer(campo: HTMLTextAreaElement) {
  campo.style.height = 'auto'
  campo.style.height = `${campo.scrollHeight}px`
}

export function ResumenEditable({ texto, onCambiar }: { texto: string; onCambiar: (nuevo: string) => void }) {
  const [editando, setEditando] = useState(false)
  const cancelar = useRef(false)
  const campo = useRef<HTMLTextAreaElement>(null)

  // Al empezar a editar, el cursor va al final (para seguir escribiendo o corregir lo último)
  useEffect(() => {
    const el = campo.current
    if (editando && el) el.setSelectionRange(el.value.length, el.value.length)
  }, [editando])

  useAlIrse(() => {
    const valor = campo.current?.value
    // Vacía no: al irse no se borra nada (al volver sigue escribiendo)
    if (editando && valor?.trim() && valor !== texto) onCambiar(valor)
  })

  if (!editando) {
    return (
      <button type="button" className={texto ? 'hoja-resumen resumen-boton' : 'hoja-resumen resumen-boton invita'} onClick={() => setEditando(true)}>
        {texto || INVITA}
      </button>
    )
  }

  function teclas(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') {
      // Es una sola línea: Enter la guarda
      e.preventDefault()
      e.currentTarget.blur()
    }
    if (e.key === 'Escape') {
      // Escape solo deja de editar; la hoja se queda abierta
      e.preventDefault()
      cancelar.current = true
      e.currentTarget.blur()
    }
  }

  return (
    <textarea
      ref={(el) => {
        campo.current = el
        if (el) crecer(el)
      }}
      className="hoja-resumen resumen-campo"
      defaultValue={texto}
      aria-label="qué toca cada día"
      placeholder={INVITA.slice(2)}
      rows={1}
      autoFocus
      enterKeyHint="done"
      onInput={(e: FormEvent<HTMLTextAreaElement>) => crecer(e.currentTarget)}
      onKeyDown={teclas}
      onBlur={(e) => {
        setEditando(false)
        if (!cancelar.current && e.target.value !== texto) onCambiar(e.target.value)
        cancelar.current = false
      }}
    />
  )
}
