// Cambiar un bloque de su semana (o agregar uno nuevo en un hueco). Cada cambio se guarda
// solo, en cuanto queda bien. Si algo no queda (el nombre no cabe, se encima con otro),
// lo dice en una frase y se queda lo último que sí quedaba bien.
// Aquí mismo cambia sus categorías ("de qué es"): "+ nueva" crea una para este bloque y
// "editar" enseña todas, para cambiar su nombre, emoji, color y qué abren.

import { useEffect, useRef, useState } from 'react'
import { conColor } from '../componentes/conColor'
import { HojaQueSube } from '../componentes/HojaQueSube'
import { cabeEnElBloque } from '../componentes/medirBloque'
import { nuevoId } from '../componentes/useEspacio'
import {
  agregarCategoria,
  borrarCategoria,
  cambiarCategoria,
  colorParaNueva,
  ponerLiga,
  type DatosCategoria,
} from '../logic/categorias'
import { borrarBloque, horaTexto, horasPosibles, ponerBloque, type Cambio, type Lugar } from '../logic/editar'
import type { DatosEspacio } from '../logic/espacio'
import { categoriaDe, DIAS, type Dia, type Semana } from '../logic/semana'
import { EditarCategoria, ListaCategorias } from './EditarCategoria'

interface Props {
  semana: Semana
  /** El bloque que se toca, o `null` si es uno nuevo */
  lugar: Lugar | null
  /** Dónde va el nuevo: su día, su hora y hasta dónde llega el hueco */
  nuevo?: { dia: Dia; de: number; hasta: number }
  /** Guarda la semana; regresa si se pudo */
  onGuardar: (semana: Semana) => Promise<boolean>
  /** Lo que tiene escrito la hoja con ese id (una categoría con algo anotado no se borra) */
  leerHoja: (id: string) => Promise<DatosEspacio>
  onCerrada: () => void
}

/** Lo que se ve en la hoja: el bloque, la lista de sus categorías o una categoría */
type Vista =
  | { de: 'bloque' }
  | { de: 'categorias' }
  /** `id` es el de una que ya existe o, en una nueva, el que va a tener; `desde` es a dónde regresa */
  | { de: 'categoria'; id: string; desde: 'bloque' | 'categorias' }

const NO_CABE = 'ese nombre no cabe en el bloque: prueba uno más corto.'
const NO_SE_GUARDO = 'no lo pude guardar: intenta otra vez.'

/** La categoría de un bloque nuevo: "para mí" (papel, sin abrir nada) si la hay */
function categoriaPorOmision(semana: Semana): string {
  return (semana.categorias.find((c) => c.abre === null && c.color === 'papel') ?? semana.categorias[0])?.id ?? ''
}

export function EditarBloque({ semana, lugar: lugarInicial, nuevo, onGuardar, leerHoja, onCerrada }: Props) {
  // La semana con lo último que quedó bien y dónde quedó el bloque. Se actualizan al momento
  // (no hasta que termina de guardarse), para que dos cambios seguidos no se pisen.
  const trabajo = useRef(semana)
  const lugar = useRef(lugarInicial)
  // Lo mismo que `trabajo`, para dibujar (las categorías cambian aquí mismo)
  const [actual, setActual] = useState(semana)
  const [yaExiste, setYaExiste] = useState(lugarInicial !== null)
  const [cambio, setCambio] = useState<Cambio>(() => {
    const b = lugarInicial ? semana.dias[lugarInicial.dia][lugarInicial.indice] : null
    if (b) {
      return { nombre: b.nombre, emoji: b.emoji, detalle: b.detalle, categoria: b.categoria, dia: lugarInicial!.dia, de: b.de, a: b.a }
    }
    const categoria = categoriaPorOmision(semana)
    const { dia, de, hasta } = nuevo!
    return { nombre: '', emoji: categoriaDe(semana, categoria)?.emoji ?? '', detalle: '', categoria, dia, de, a: Math.min(de + 1, hasta) }
  })
  const [motivo, setMotivo] = useState('')
  // Si lo último que se mandó a guardar no se guardó. Cada vez se guarda la semana completa,
  // así que el siguiente cambio que sí se guarde lleva también este.
  const [noSeGuardo, setNoSeGuardo] = useState(false)
  const aviso = noSeGuardo ? NO_SE_GUARDO : ''
  const [borrando, setBorrando] = useState(false)
  const [vista, setVista] = useState<Vista>({ de: 'bloque' })

  // Al pasar de una vista a otra, se empieza desde arriba
  const contenido = useRef<HTMLDivElement>(null)
  useEffect(() => {
    contenido.current?.closest('.hoja-contenido')?.scrollTo({ top: 0 })
  }, [vista])

  function guardar(nueva: Semana) {
    trabajo.current = nueva
    setActual(nueva)
    void onGuardar(nueva).then((ok) => {
      // Solo cuenta lo último: si después ya se mandó otra, esa dirá
      if (trabajo.current === nueva) setNoSeGuardo(!ok)
    })
  }

  /** Pone el bloque como dice `siguiente` sobre `base`. Si queda, regresa la semana nueva; si no, dice por qué. */
  function ponerEn(base: Semana, siguiente: Cambio): Semana | null {
    setCambio(siguiente)
    setBorrando(false)
    const r = ponerBloque(base, lugar.current, siguiente)
    if (!r.ok) {
      setMotivo(r.motivo)
      return null
    }
    const color = categoriaDe(r.semana, siguiente.categoria)?.color ?? 'papel'
    const horas = base.horas.fin - base.horas.inicio
    if (!cabeEnElBloque({ ...siguiente, nombre: siguiente.nombre.trim(), color, horas })) {
      setMotivo(NO_CABE)
      return null
    }
    setMotivo('')
    lugar.current = r.lugar
    setYaExiste(true)
    return r.semana
  }

  function cambiar(parte: Partial<Cambio>) {
    const siguiente = { ...cambio, ...parte }
    // En un bloque nuevo, al escoger de qué es, trae su emoji (en uno que ya existe, el suyo se queda)
    if (parte.categoria && !yaExiste) siguiente.emoji = categoriaDe(trabajo.current, parte.categoria)?.emoji ?? siguiente.emoji
    const nueva = ponerEn(trabajo.current, siguiente)
    if (nueva) guardar(nueva)
  }

  async function borrar(cerrar: () => void) {
    if (!lugar.current) return cerrar()
    if (!borrando) return setBorrando(true)
    const sinEl = borrarBloque(trabajo.current, lugar.current)
    if (await onGuardar(sinEl)) {
      trabajo.current = sinEl
      lugar.current = null
      cerrar()
    } else {
      setNoSeGuardo(true)
    }
  }

  /* ── Sus categorías ── */

  function abrirNueva(desde: 'bloque' | 'categorias') {
    setVista({ de: 'categoria', id: nuevoId(), desde })
  }

  function regresar() {
    setVista(vista.de === 'categoria' && vista.desde === 'categorias' ? { de: 'categorias' } : { de: 'bloque' })
  }

  function agregar(id: string, desde: 'bloque' | 'categorias', datos: DatosCategoria): string {
    const r = agregarCategoria(trabajo.current, datos, id)
    if (!r.ok) return r.motivo
    const creada = r.semana.categorias.at(-1)!
    let nueva = r.semana
    // Hecha desde el bloque: es para este bloque. Si el bloque es nuevo y aún no tiene nombre,
    // solo queda escogida (no hay nada que decirle todavía)
    if (desde === 'bloque') {
      const siguiente = { ...cambio, categoria: creada.id, emoji: yaExiste ? cambio.emoji : creada.emoji }
      if (yaExiste || siguiente.nombre.trim()) nueva = ponerEn(nueva, siguiente) ?? nueva
      else setCambio(siguiente)
    }
    guardar(nueva)
    if (creada.id !== id) setVista({ de: 'categoria', id: creada.id, desde })
    return ''
  }

  function cambiarLaCategoria(id: string, datos: Partial<DatosCategoria>): string {
    const r = cambiarCategoria(trabajo.current, id, datos)
    if (!r.ok) return r.motivo
    guardar(r.semana)
    // En un bloque nuevo, su emoji sigue al de su categoría
    if (!yaExiste && cambio.categoria === id) setCambio({ ...cambio, emoji: categoriaDe(r.semana, id)?.emoji ?? cambio.emoji })
    return ''
  }

  function borrarLaCategoria(id: string) {
    const r = borrarCategoria(trabajo.current, id)
    if (!r.ok) return
    guardar(r.semana)
    // Si este bloque la tenía escogida (sin guardar todavía), regresa a la que tiene guardada.
    // En un bloque nuevo, su emoji regresa con ella.
    if (cambio.categoria === id) {
      const guardado = lugar.current ? r.semana.dias[lugar.current.dia][lugar.current.indice] : null
      const otra = guardado?.categoria ?? categoriaPorOmision(r.semana)
      const emoji = yaExiste ? cambio.emoji : (categoriaDe(r.semana, otra)?.emoji ?? cambio.emoji)
      setCambio({ ...cambio, categoria: otra, emoji })
    }
    regresar()
  }

  const horas = horasPosibles(actual)
  let titulo = cambio.nombre.trim() ? `${cambio.emoji} ${cambio.nombre}`.trim() : 'bloque nuevo'
  if (vista.de === 'categorias') titulo = 'mis categorías'
  const categoriaAbierta = vista.de === 'categoria' ? categoriaDe(actual, vista.id) : undefined
  if (vista.de === 'categoria') titulo = categoriaAbierta ? `${categoriaAbierta.emoji} ${categoriaAbierta.nombre}`.trim() : 'categoría nueva'

  return (
    <HojaQueSube titulo={titulo} onCerrada={onCerrada}>
      {(cerrar) => (
        <div ref={contenido}>
          {vista.de === 'categorias' && (
            <ListaCategorias
              semana={actual}
              aviso={aviso}
              onAbrir={(id) => setVista({ de: 'categoria', id, desde: 'categorias' })}
              onNueva={() => abrirNueva('categorias')}
              onListo={regresar}
            />
          )}

          {vista.de === 'categoria' && (
            <EditarCategoria
              key={vista.id}
              semana={actual}
              categoria={categoriaAbierta ?? null}
              colorInicial={colorParaNueva(actual)}
              aviso={aviso}
              leerHoja={leerHoja}
              onAgregar={(datos) => agregar(vista.id, vista.desde, datos)}
              onCambiar={(datos) => cambiarLaCategoria(vista.id, datos)}
              onLiga={(valor) => {
                const r = ponerLiga(trabajo.current, vista.id, valor)
                if (r.ok) guardar(r.semana)
                return r.ok
              }}
              onBorrar={() => borrarLaCategoria(vista.id)}
              onListo={regresar}
            />
          )}

          {vista.de === 'bloque' && (
            <form className="editor" onSubmit={(e) => e.preventDefault()}>
              <div className="editor-renglon">
                <label className="editor-campo editor-emoji">
                  <span className="etiqueta">emoji</span>
                  <input className="campo" value={cambio.emoji} onChange={(e) => cambiar({ emoji: e.target.value })} />
                </label>
                <label className="editor-campo">
                  <span className="etiqueta">nombre</span>
                  <input
                    className="campo"
                    value={cambio.nombre}
                    autoFocus={!lugarInicial && !cambio.nombre}
                    enterKeyHint="done"
                    onChange={(e) => cambiar({ nombre: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  />
                </label>
              </div>

              <fieldset className="editor-grupo con-accion">
                <legend className="etiqueta">de qué es</legend>
                <button type="button" className="enlace editor-grupo-accion" onClick={() => setVista({ de: 'categorias' })}>
                  editar
                </button>
                <div className="opciones">
                  {actual.categorias.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="opcion"
                      aria-pressed={cambio.categoria === c.id}
                      onClick={() => cambiar({ categoria: c.id })}
                    >
                      <span {...conColor(c.color, 'punto')} aria-hidden="true" />
                      {c.nombre}
                    </button>
                  ))}
                  <button type="button" className="opcion opcion-nueva" onClick={() => abrirNueva('bloque')}>
                    + nueva
                  </button>
                </div>
              </fieldset>

              <fieldset className="editor-grupo">
                <legend className="etiqueta">día</legend>
                <div className="opciones">
                  {DIAS.map((d) => (
                    <button key={d} type="button" className="opcion" aria-pressed={cambio.dia === d} onClick={() => cambiar({ dia: d })}>
                      {d}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="editor-renglon editor-horas">
                <label className="editor-campo">
                  <span className="etiqueta">empieza</span>
                  <select className="campo" value={cambio.de} onChange={(e) => cambiar({ de: Number(e.target.value) })}>
                    {horas.slice(0, -1).map((h) => (
                      <option key={h} value={h}>
                        {horaTexto(h)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="editor-campo">
                  <span className="etiqueta">acaba</span>
                  <select className="campo" value={cambio.a} onChange={(e) => cambiar({ a: Number(e.target.value) })}>
                    {horas.slice(1).map((h) => (
                      <option key={h} value={h}>
                        {horaTexto(h)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="editor-campo">
                <span className="etiqueta">qué toca ahí</span>
                <input
                  className="campo"
                  value={cambio.detalle}
                  placeholder="si quieres, una línea"
                  enterKeyHint="done"
                  onChange={(e) => cambiar({ detalle: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
              </label>

              {/* El lugar del aviso ya está apartado: cuando sale o se va, nada se mueve */}
              <p className="pegar-error" role="status">
                {motivo || aviso}
              </p>
              <button type="button" className="boton" onClick={cerrar}>
                listo
              </button>
              {yaExiste && (
                <button type="button" className="enlace enlace-suelto" onClick={() => borrar(cerrar)}>
                  {borrando ? 'toca otra vez para borrarlo' : 'borrar este bloque'}
                </button>
              )}
            </form>
          )}
        </div>
      )}
    </HojaQueSube>
  )
}
