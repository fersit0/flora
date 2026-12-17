// Sus categorías, dentro de la hoja de editar un bloque:
// - "mis categorías": todas, para tocar una y cambiarla;
// - una categoría (o una nueva): su emoji y nombre, su color, qué abre y, si abre una liga, cuál.
// Cada cambio se guarda solo, en cuanto queda bien. Si el nombre no sirve (vacío o el de otra),
// lo dice en una frase y se queda lo último que sí quedaba bien.

import { useEffect, useState } from 'react'
import { CampoLiga } from '../componentes/CampoLiga'
import { conColor } from '../componentes/conColor'
import { RuedaDeColor } from '../componentes/RuedaDeColor'
import { OPCIONES_QUE_ABRE, queAbre, usosDeCategoria, type DatosCategoria, type QueAbre } from '../logic/categorias'
import { nombreDeColor } from '../logic/colores'
import type { DatosEspacio } from '../logic/espacio'
import { COLORES, type Categoria, type Color, type Semana } from '../logic/semana'

/** Qué abre, en palabras, para la lista */
function textoDeQueAbre(c: Categoria): string {
  const que = queAbre(c)
  if (que === 'comida') return 'una comida'
  if (que === 'nada') return 'no abre nada'
  return `abre ${OPCIONES_QUE_ABRE.find((o) => o.que === que)!.texto}`
}

interface PropsLista {
  semana: Semana
  /** Si lo último no se pudo guardar, lo dice */
  aviso: string
  onAbrir: (id: string) => void
  onNueva: () => void
  onListo: () => void
}

/** Todas sus categorías: tocar una la abre para cambiarla */
export function ListaCategorias({ semana, aviso, onAbrir, onNueva, onListo }: PropsLista) {
  return (
    <div className="editor">
      <p className="nota">toca una para cambiarla.</p>
      <ul className="renglones lista-categorias">
        {semana.categorias.map((c) => (
          <li key={c.id}>
            <button type="button" className="fila" onClick={() => onAbrir(c.id)}>
              <span {...conColor(c.color, 'punto')} aria-hidden="true" />
              <span className="fila-textos">
                <span className="fila-nombre">{c.emoji ? `${c.emoji} ${c.nombre}` : c.nombre}</span>
                <span className="fila-abre">{textoDeQueAbre(c)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="opciones lista-categorias-nueva">
        <button type="button" className="opcion opcion-nueva" onClick={onNueva}>
          + nueva
        </button>
      </div>
      <p className="pegar-error" role="status">
        {aviso}
      </p>
      <button type="button" className="boton" onClick={onListo}>
        listo
      </button>
    </div>
  )
}

interface PropsCategoria {
  semana: Semana
  /** La categoría, o `null` si es nueva y todavía no tiene nombre */
  categoria: Categoria | null
  /** El color con el que empieza una nueva */
  colorInicial: Color
  /** Si lo último no se pudo guardar, lo dice */
  aviso: string
  /** Lo que tiene escrito la hoja con ese id (para no borrar una categoría con cosas anotadas) */
  leerHoja: (id: string) => Promise<DatosEspacio>
  /** Crea la nueva; regresa por qué no se pudo, o '' */
  onAgregar: (datos: DatosCategoria) => string
  /** Guarda solo lo que cambió; regresa por qué no se pudo, o '' */
  onCambiar: (cambio: Partial<DatosCategoria>) => string
  /** Guarda su liga; regresa si se pudo */
  onLiga: (valor: string) => boolean
  onBorrar: () => void
  onListo: () => void
}

export function EditarCategoria(props: PropsCategoria) {
  const { semana, categoria, colorInicial, aviso, leerHoja, onAgregar, onCambiar, onLiga, onBorrar, onListo } = props
  const [datos, setDatos] = useState<DatosCategoria>(() => {
    if (!categoria) return { nombre: '', emoji: '', color: colorInicial, que: 'pendientes' }
    const que = queAbre(categoria)
    // Las comidas no cambian lo que abren: la opción ni se enseña
    return { nombre: categoria.nombre, emoji: categoria.emoji, color: categoria.color, que: que === 'comida' ? 'nada' : que }
  })
  // Lo del nombre va aparte: mientras el nombre no sirva, lo demás (color, emoji…) sí se guarda
  const [motivoNombre, setMotivoNombre] = useState('')
  const [motivoOtro, setMotivoOtro] = useState('')
  const [borrando, setBorrando] = useState(false)
  const esComida = categoria !== null && queAbre(categoria) === 'comida'
  const sinUso = categoria !== null && usosDeCategoria(semana, categoria.id) === 0 && semana.categorias.length > 1
  const clave = categoria?.abre && 'liga' in categoria.abre ? categoria.abre.liga : null

  // Si su hoja tiene algo anotado (aunque ya no la abra), no se borra: lo que escribió no se pierde.
  // Mientras se revisa, el botón no sale.
  const id = categoria?.id ?? null
  const [hojaVacia, setHojaVacia] = useState<boolean | null>(null)
  useEffect(() => {
    if (!id || !sinUso) return
    let sigue = true
    leerHoja(id).then(
      (d) => sigue && setHojaVacia(d.pendientes.length === 0 && !d.contenidos.trim() && d.ideas.length === 0),
      () => sigue && setHojaVacia(false),
    )
    return () => {
      sigue = false
    }
  }, [id, sinUso, leerHoja])

  function cambiar(parte: Partial<DatosCategoria>) {
    const siguiente = { ...datos, ...parte }
    setDatos(siguiente)
    setBorrando(false)
    if (!categoria) {
      // Una nueva se crea en cuanto tiene nombre; mientras, no hay nada que decir
      setMotivoNombre(siguiente.nombre.trim() ? onAgregar(siguiente) : '')
      return
    }
    const motivo = onCambiar(parte)
    if ('nombre' in parte) setMotivoNombre(motivo)
    else setMotivoOtro(motivo)
  }

  return (
    <form className="editor" onSubmit={(e) => e.preventDefault()}>
      <div className="editor-renglon">
        <label className="editor-campo editor-emoji">
          <span className="etiqueta">emoji</span>
          <input className="campo" value={datos.emoji} onChange={(e) => cambiar({ emoji: e.target.value })} />
        </label>
        <label className="editor-campo">
          <span className="etiqueta">nombre</span>
          <input
            className="campo"
            value={datos.nombre}
            autoFocus={!categoria}
            enterKeyHint="done"
            onChange={(e) => cambiar({ nombre: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </label>
      </div>

      <fieldset className="editor-grupo">
        <legend className="etiqueta">color</legend>
        <div className="colores">
          {COLORES.map((color) => (
            <button
              key={color}
              type="button"
              className={`muestra color-${color}`}
              aria-label={nombreDeColor(color)}
              aria-pressed={datos.color === color}
              onClick={() => cambiar({ color })}
            />
          ))}
          <RuedaDeColor color={datos.color} onCambiar={(color) => cambiar({ color })} />
        </div>
      </fieldset>

      {!esComida && (
        <fieldset className="editor-grupo">
          <legend className="etiqueta">qué abre</legend>
          <div className="opciones">
            {OPCIONES_QUE_ABRE.map((o) => (
              <button
                key={o.que}
                type="button"
                className="opcion"
                aria-pressed={datos.que === o.que}
                onClick={() => cambiar({ que: o.que as QueAbre })}
              >
                {o.texto}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {clave !== null && datos.que === 'liga' && (
        <CampoLiga key={clave} etiqueta="su liga" valor={semana.ligas[clave] ?? ''} onGuardar={onLiga} />
      )}

      {/* El lugar del aviso ya está apartado: cuando sale o se va, nada se mueve */}
      <p className="pegar-error" role="status">
        {motivoNombre || motivoOtro || aviso}
      </p>
      <button type="button" className="boton" onClick={onListo}>
        listo
      </button>
      {sinUso && hojaVacia === false && <p className="nota nota-suelta">su hoja tiene cosas anotadas, por eso no se borra.</p>}
      {sinUso && hojaVacia === true && (
        <button
          type="button"
          className="enlace enlace-suelto"
          onClick={() => (borrando ? onBorrar() : setBorrando(true))}
        >
          {borrando ? 'toca otra vez para borrarla' : 'borrar esta categoría'}
        </button>
      )}
    </form>
  )
}
