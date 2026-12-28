"use client"

// Los proyectos de Cuarto completo se guardan solos en la cuenta y se abren en cualquier equipo.
// Primero en este navegador y luego en la cuenta: si se va el internet no se pierde nada y sube
// al volver. Sin sesión no manda nada: queda el guardado del navegador, como siempre.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { abrirProyectoDeCuenta, borrarProyectoDeCuenta, guardarProyectoEnCuenta, listarProyectos } from "@/lib/muebles/accionesProyectos"

import { DOC_INICIO, escribirProyectos, firma, guardarProyecto, huella, idProyecto, leerDoc, leerProyectos, limpiarNombre, NOMBRE_NUEVO, type Doc, type Ficha, type Proyecto } from "./docEstudio"
import { conciliar, type EnLista, idLocalDe, juntar, type Remoto, remotoValido, sinSubir } from "./nube"

/** leyendo · sin-cuenta · guardando · guardado: la cuenta está al día · fallo: se reintenta solo · lleno: no caben más */
export type EstadoProyectos = "leyendo" | "sin-cuenta" | "guardando" | "guardado" | "fallo" | "lleno"
type Abrir = (p: { id: string | null; nombre: string; doc: Doc }) => void

/** Espera a que dejen de mover cosas antes de guardar. */
const PAUSA = 2000
/** Al regresar a la pestaña se revisa si algo cambió en otro equipo, a lo más cada tanto. */
const REVISAR_CADA = 30_000

type Opciones = {
  doc: Doc
  nombre: string
  proyectoId: string | null
  /** ya se recuperó lo de este navegador */
  cargado: boolean
  marcar: (id: string | null) => void
  cambiarNombre: (n: string) => void
  abrir: Abrir
  /** lo que se enseña en la lista: foto chica, costo y seña del diseño */
  ficha: () => Promise<Ficha>
}

export function useProyectosCuenta(o: Opciones) {
  const ref = useRef(o)
  ref.current = o
  const [estado, setEstado] = useState<EstadoProyectos>("leyendo")
  const [aviso, setAviso] = useState("")
  const [locales, setLocales] = useState<Proyecto[]>([])
  const [remotos, setRemotos] = useState<Remoto[]>([])
  const [abriendo, setAbriendo] = useState<string | null>(null)
  const cuenta = useRef<string | null>(null)
  const remotosRef = useRef<Remoto[]>([])
  const ponerRemotos = (l: Remoto[]) => {
    remotosRef.current = l
    setRemotos(l)
  }
  // el diseño de pantalla que no hay que guardar solo (lo borraron, o es de otra cuenta): vale hasta que cambie
  const omitir = useRef("")
  // todo lo que toca la cuenta va en fila: dos envíos a la vez se pisarían la versión
  const fila = useRef<Promise<unknown>>(Promise.resolve())
  const enFila = <T,>(f: () => Promise<T>): Promise<T> => {
    const p = fila.current.then(f, f)
    fila.current = p.catch(() => {})
    return p
  }
  const releer = () => setLocales(leerProyectos())
  const cambiarLocal = (id: string, f: (p: Proyecto) => Proyecto) => {
    escribirProyectos(leerProyectos().map((p) => (p.id === id ? f(p) : p)))
    releer()
  }

  /** Sube un proyecto de este navegador. Regresa false si no quedó en la cuenta. */
  const subir = useCallback(async (id: string, previo = false): Promise<boolean> => {
    const p = leerProyectos().find((x) => x.id === id)
    const de = cuenta.current
    if (!p || !de || (p.nube && p.nube.cuenta !== de)) return false
    const h = huella(p.nombre, p.doc)
    const muebles = p.doc.items.length
    const r = await guardarProyectoEnCuenta({
      ...(p.nube ? { id: p.nube.id, version: p.nube.version } : { clave: p.id }),
      cuenta: de,
      ...(previo ? { sin_aviso: true } : {}),
      nombre: p.nombre,
      resumen: `${muebles} ${muebles === 1 ? "mueble" : "muebles"}`,
      datos: { doc: p.doc, ...(p.ficha ? { ficha: p.ficha } : {}) } as Record<string, unknown>,
    }).catch(() => null)
    if (r?.ok) {
      const version = new Date(r.actualizado || Date.now()).toISOString()
      cambiarLocal(id, (x) => ({ ...x, nube: { id: r.id, cuenta: de, version, huella: h } }))
      ponerRemotos([{ id: r.id, nombre: p.nombre, version, ...(p.ficha ? { ficha: p.ficha } : {}) }, ...remotosRef.current.filter((x) => x.id !== r.id)])
      setEstado("guardado")
      return true
    }
    if (r?.motivo === "choque") {
      // alguien (o él mismo en otro equipo) lo cambió: aquél se queda como está y lo de aquí sigue como copia
      const copia: Proyecto = { id: idProyecto(), nombre: `${p.nombre.slice(0, 52)} (copia)`, fecha: Date.now(), doc: p.doc, ...(p.ficha ? { ficha: p.ficha } : {}) }
      escribirProyectos([copia, ...leerProyectos().filter((x) => x.id !== id)])
      releer()
      if (ref.current.proyectoId === id) {
        ref.current.marcar(copia.id)
        ref.current.proyectoId = copia.id
        ref.current.cambiarNombre(copia.nombre)
      }
      setAviso(`“${p.nombre}” también cambió en otro equipo. Lo de aquí quedó como “${copia.nombre}”.`)
      return subir(copia.id, previo)
    }
    if (r?.motivo === "no_existe") {
      cambiarLocal(id, ({ nube: _n, ...x }) => x)
      return subir(id, previo)
    }
    if (r?.motivo === "lleno") {
      setEstado("lleno")
      setAviso(r.mensaje)
    } else if (r?.motivo === "otra_cuenta") {
      cuenta.current = null
      setEstado("fallo")
    } else if (r?.noAutenticado) {
      cuenta.current = null
      setEstado("sin-cuenta")
    } else setEstado("fallo")
    return false
  }, [])

  /** Guarda lo de pantalla si cambió: en el navegador y en la cuenta. */
  const guardarAhora = useCallback(async (extra?: Partial<Ficha>) => {
    const de = cuenta.current
    const { doc, nombre, proyectoId, marcar, cambiarNombre } = ref.current
    if (!de) return
    const local = proyectoId ? leerProyectos().find((p) => p.id === proyectoId) : undefined
    if (local?.nube && local.nube.cuenta !== de) return
    const h = huella(nombre, doc)
    // la cocina de inicio sin tocar no es un proyecto, salvo que se cotice o se compre tal cual
    if (!local && !extra && (!doc.items.length || h === omitir.current || firma(doc) === firma(DOC_INICIO()))) return
    if (local && !extra && !sinSubir(local) && huella(local.nombre, local.doc) === h) return
    setEstado("guardando")
    const f = await ref.current.ficha()
    // mientras se hacía la foto se abrió otro proyecto: éste ya lo guardó quien lo cerró
    if (ref.current.proyectoId !== proyectoId) return
    const r = guardarProyecto(local?.id || null, nombre, doc, { ...f, ...extra })
    if (!r.ok) {
      setEstado("lleno")
      return setAviso(r.error)
    }
    if (!local) {
      marcar(r.proyecto.id)
      ref.current.proyectoId = r.proyecto.id
    }
    if (r.proyecto.nombre !== limpiarNombre(nombre)) cambiarNombre(r.proyecto.nombre)
    releer()
    // sólo se marcó como cotizado o descargado: el diseño es el mismo, pero la ficha sí sube
    if (extra && r.proyecto.nube) cambiarLocal(r.proyecto.id, (p) => ({ ...p, nube: { ...p.nube!, huella: "ficha" } }))
    await subir(r.proyecto.id)
  }, [subir])

  /** Baja un proyecto de la cuenta y lo deja en este navegador. */
  const bajar = useCallback(async (remotoId: string): Promise<Proyecto | string> => {
    const r = await abrirProyectoDeCuenta(remotoId).catch(() => null)
    if (!r?.ok) return r?.mensaje || "No se pudo abrir: revisa tu internet."
    const doc = leerDoc(r.diseno.datos?.doc)
    const rem = remotoValido({ ...r.diseno, ficha: r.diseno.datos?.ficha })
    if (!doc || !rem || !cuenta.current) return "Ese proyecto no se puede abrir en Cuarto completo."
    const lista = leerProyectos()
    const id = lista.find((p) => p.nube?.id === remotoId)?.id || idLocalDe(remotoId)
    const p: Proyecto = { id, nombre: rem.nombre, fecha: Date.parse(rem.version), doc, ...(rem.ficha ? { ficha: rem.ficha } : {}), nube: { id: remotoId, cuenta: cuenta.current, version: rem.version, huella: huella(rem.nombre, doc) } }
    // si ya no caben, deja su lugar el más viejo que está completo en la cuenta
    let otros = lista.filter((x) => x.id !== id)
    if (otros.length >= 30) {
      const sale = [...otros].reverse().find((x) => !sinSubir(x))
      if (!sale) return "Tienes demasiados proyectos sin subir en este navegador. Borra uno para abrir otro."
      otros = otros.filter((x) => x !== sale)
    }
    escribirProyectos([p, ...otros])
    releer()
    return p
  }, [])

  const ultima = useRef(0)
  /** Lee la cuenta y pone al día los dos lados. */
  const sincronizar = useCallback(async () => {
    ultima.current = Date.now()
    const r = await listarProyectos().catch(() => null)
    if (!r?.ok) {
      if (r?.noAutenticado) cuenta.current = null
      releer()
      return setEstado(r?.noAutenticado ? "sin-cuenta" : "fallo")
    }
    // el servidor todavía es de una versión anterior: se queda como estaba
    if (!r.cuenta) return setEstado("sin-cuenta")
    cuenta.current = r.cuenta
    const rem = r.disenos.map(remotoValido).filter((x): x is Remoto => !!x)
    ponerRemotos(rem)
    const { doc, nombre, proyectoId } = ref.current
    const antes = leerProyectos()
    const abierto = antes.find((p) => p.id === proyectoId)
    // lo abierto puede traer cambios que aún no pasaban a su proyecto
    if (abierto && huella(abierto.nombre, abierto.doc) !== huella(nombre, doc)) guardarProyecto(abierto.id, nombre, doc)
    if (abierto?.nube && abierto.nube.cuenta !== r.cuenta) {
      // era de otra cuenta de este navegador: a la que entró no se le mezcla
      ref.current.abrir({ id: null, nombre: NOMBRE_NUEVO, doc: DOC_INICIO() })
    }
    const c = conciliar(leerProyectos(), rem, r.cuenta)
    escribirProyectos(c.locales)
    releer()
    if (proyectoId && c.borrados.includes(proyectoId)) {
      omitir.current = huella(nombre, doc)
      ref.current.marcar(null)
      ref.current.proyectoId = null
    }
    setEstado("guardado")
    if (proyectoId && c.viejos.includes(proyectoId) && abierto?.nube) {
      const p = await bajar(abierto.nube.id)
      // si en lo que bajaba siguió diseñando, no se le cambia la pantalla: al guardar quedará como copia
      if (typeof p !== "string" && huella(ref.current.nombre, ref.current.doc) === huella(nombre, doc)) ref.current.abrir(p)
    }
    // los que ya estaban sin cuenta no son un aviso de cliente nuevo; el que tiene abierto, sí
    for (const id of c.subir) if (!(await subir(id, id !== proyectoId)) && !cuenta.current) break
  }, [bajar, subir])

  // al abrir, y al regresar a la pestaña o al internet
  const { cargado } = o
  useEffect(() => {
    if (!cargado) return
    let vivo = true
    const pedido = new URL(window.location.href).searchParams.get("abrir")
    void enFila(sincronizar).then(async () => {
      // liga de los correos: ?abrir=<id> abre ese proyecto, si es de esta cuenta
      if (!vivo || !pedido || !cuenta.current || !remotosRef.current.some((r) => r.id === pedido)) return
      await enFila(() => guardarAhora())
      const p = await bajar(pedido)
      if (typeof p === "string") return setAviso(p)
      ref.current.abrir(p)
      const url = new URL(window.location.href)
      url.searchParams.delete("abrir")
      window.history.replaceState(window.history.state, "", url.toString())
    })
    const volver = () => document.visibilityState === "visible" && Date.now() - ultima.current > REVISAR_CADA && void enFila(sincronizar)
    const conRed = () => void enFila(sincronizar)
    document.addEventListener("visibilitychange", volver)
    window.addEventListener("online", conRed)
    return () => {
      vivo = false
      document.removeEventListener("visibilitychange", volver)
      window.removeEventListener("online", conRed)
    }
  }, [cargado]) // eslint-disable-line react-hooks/exhaustive-deps

  // se guarda solo
  const { doc, nombre, proyectoId } = o
  const conCuenta = estado !== "leyendo" && estado !== "sin-cuenta"
  useEffect(() => {
    if (!cargado || !conCuenta) return
    const t = setTimeout(() => void enFila(() => guardarAhora()), PAUSA)
    return () => clearTimeout(t)
  }, [doc, nombre, proyectoId, cargado, conCuenta]) // eslint-disable-line react-hooks/exhaustive-deps

  const lista = useMemo(() => juntar(locales, conCuenta ? remotos : [], conCuenta ? cuenta.current : null), [locales, remotos, conCuenta])

  /** Abre un proyecto de la lista. Antes guarda el que estaba. */
  const abrirDeLista = async (x: EnLista) => {
    if (abriendo) return
    setAviso("")
    setAbriendo(x.clave)
    try {
      await enFila(() => guardarAhora())
      const alDia = x.local && (!x.remoto || !x.local.nube || x.remoto.version === x.local.nube.version || sinSubir(x.local))
      const local = alDia ? leerProyectos().find((p) => p.id === x.local!.id) : null
      const p = local || (x.remoto ? await enFila(() => bajar(x.remoto!.id)) : "No se encontró ese proyecto.")
      if (typeof p === "string") return void setAviso(p)
      ref.current.abrir(p)
      return true
    } finally {
      setAbriendo(null)
    }
  }
  const quitar = async (x: EnLista) => {
    setAviso("")
    if (x.remoto && conCuenta) {
      const r = await enFila(() => borrarProyectoDeCuenta(x.remoto!.id).catch(() => null))
      if (!r?.ok) return void setAviso(r?.mensaje || "No se pudo borrar: revisa tu internet.")
      ponerRemotos(remotosRef.current.filter((r2) => r2.id !== x.remoto!.id))
    }
    if (x.local) {
      if (!escribirProyectos(leerProyectos().filter((p) => p.id !== x.local!.id))) return void setAviso("No se pudo borrar: el navegador no deja escribir.")
      if (x.local.id === ref.current.proyectoId) {
        // lo borró a propósito: lo de pantalla no se vuelve a guardar hasta que lo cambie
        omitir.current = huella(ref.current.nombre, ref.current.doc)
        ref.current.marcar(null)
      }
    }
    releer()
    if (estado === "lleno") setEstado("guardado")
  }

  return {
    estado,
    conCuenta,
    aviso,
    setAviso,
    lista,
    abriendo,
    releer,
    abrirDeLista,
    quitar,
    ficha: () => ref.current.ficha(),
    /** guarda ya (antes de abrir otro o de empezar uno nuevo) */
    guardarAhora: () => enFila(() => guardarAhora()),
    /** se cotizó o se bajaron los archivos de este diseño */
    anotar: (x: Partial<Ficha>) => void enFila(() => guardarAhora(x)),
    reintentar: () => void enFila(sincronizar),
  }
}
export type ProyectosCuenta = ReturnType<typeof useProyectosCuenta>
