// El campo para pegar una liga (en "mis ligas" de los ajustes y en una categoría que abre una
// liga). Se guarda al salir del campo o al irse a otra app (iOS puede cerrar Flora sin avisar).
// Si lo que pegó no es una liga, lo dice en lugar de la etiqueta: así nada se mueve.

import { useState } from 'react'
import { useAlIrse } from './Renglon'

interface Props {
  etiqueta: string
  /** La liga que tiene ahorita */
  valor: string
  /** Guarda la liga; regresa si se pudo (si no es una dirección, no) */
  onGuardar: (valor: string) => Promise<boolean> | boolean
}

export function CampoLiga({ etiqueta, valor, onGuardar }: Props) {
  const [texto, setTexto] = useState(valor)
  const [fallo, setFallo] = useState(false)

  async function guardar() {
    if (texto.trim() === valor.trim()) return
    setFallo(!(await onGuardar(texto)))
  }
  useAlIrse(guardar)

  return (
    <div className="liga">
      <label>
        <span className="etiqueta" aria-live="polite">
          {fallo ? 'esa liga no la pude leer.' : etiqueta}
        </span>
        <input
          aria-label={etiqueta}
          className="campo"
          type="url"
          inputMode="url"
          value={texto}
          placeholder="pega aquí la liga"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="done"
          onChange={(e) => {
            setTexto(e.target.value)
            setFallo(false)
          }}
          onBlur={guardar}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </label>
    </div>
  )
}
