// Dashboard > Subir diseños: la forma fácil de dar de alta los diseños digitales
// de HETNA: un archivo, muchos, una carpeta completa o un ZIP.
//   1. Arrastra (STL, DXF, DWG, SVG, PDF, ZIP…). Los formatos con el mismo nombre
//      (mesa.dxf + mesa.dwg + mesa.pdf) son UN producto. Una carpeta puede subirse
//      como diseños sueltos, como un solo paquete, o las dos cosas.
//   2. Las fotos se hacen solas en madera, aquí en el navegador (lib/fotos-diseno.ts).
//      También se puede usar una foto propia del mismo nombre (mesa.jpg).
//   3. "Preparar": sube el archivo al almacenamiento privado y la IA escribe la ficha
//      completa: título SEO, descripción, etiquetas, FAQ, categoría y precio (o el
//      precio que se ponga arriba para todos).
//   4. Revisa, corrige y "Publicar": queda a la venta con descarga automática.
// Backend: /admin/hetna-subir-disenos (packages/api/src/lib/subir-disenos.ts).
import { useEffect, useRef, useState } from "react"
import type { CSSProperties, DragEvent } from "react"

import { fotosDeDiseno, seDibuja } from "../../lib/fotos-diseno"
import { girarPieza, TONOS, type PiezaStl, type Tono } from "../../lib/fotos-stl"
import { crearZip, leerZip } from "../../lib/zip-ligero"

type ModoFoto = "original" | "fondo_blanco" | "escena"
type Modo = "madera" | ModoFoto
type ComoCarpeta = "sueltos" | "paquete" | "ambos"
type ConRuta = { f: File; ruta: string }
type Licencia = "personal" | "comercial_limitada" | "comercial_ampliada"
type Ficha = {
  titulo: string
  titulo_seo: string
  handle: string
  descripcion_corta: string
  descripcion_larga: string
  caracteristicas: string
  formatos: string
  subcategoria: string
  tags: string
  keyword_principal: string
  meta_description: string
  faq: { p: string; r: string }[]
  precio_mxn: number
  licencia: Licencia
  nota: string
}
type Estado = "pendiente" | "trabajando" | "listo" | "publicando" | "publicado" | "error"
type Item = {
  id: string
  nombre: string
  archivos: File[] // los formatos del mismo diseño, o todo lo de la carpeta si es paquete
  paquete: boolean
  propia: File | null // foto que subió el dueño
  fotos: File[] // hechas aquí: portada y las demás
  tono: Tono
  giro?: PiezaStl["giro"]
  datos: string // medidas y contenido, para que la IA no invente
  preview: string
  modo: Modo
  estado: Estado
  paso: string
  sku: string
  storage_key: string
  formato: string
  imagen_url: string
  extras_url: string[]
  ficha: Ficha | null
  gratis: boolean
  derechos: boolean
  error: string
  url: string
  categoria: string
  abierto: boolean
}
type Config = { ia_texto: boolean; ia_imagen: boolean; subcategorias: string[]; extensiones: string[]; max_mb_archivo: number; max_mb_imagen: number }

const C = {
  borde: "var(--border-base, #e5e5e5)",
  fondo: "var(--bg-base, #ffffff)",
  suave: "var(--bg-subtle, #f7f7f5)",
  tenue: "var(--fg-subtle, #6b6a63)",
  naranja: "#C2560A",
  verde: "#1E7B3A",
  rojo: "#B42318",
  ambar: "#B54708",
}
const caja: CSSProperties = { background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 12, padding: 16, marginBottom: 14 }
const campo: CSSProperties = { width: "100%", padding: "7px 9px", border: `1px solid ${C.borde}`, borderRadius: 8, fontSize: 13.5, background: C.fondo, color: "inherit", boxSizing: "border-box", fontFamily: "inherit" }
const boton: CSSProperties = { background: C.naranja, color: "#fff", border: 0, borderRadius: 8, padding: "8px 14px", fontWeight: 700, cursor: "pointer", fontSize: 13.5 }
const botonClaro: CSSProperties = { ...boton, background: C.suave, color: "inherit", border: `1px solid ${C.borde}` }
const etiqueta: CSSProperties = { display: "block", fontSize: 12, fontWeight: 600, color: C.tenue, marginBottom: 3 }

const IMAGEN = /\.(png|jpe?g|webp)$/i
const TODAS = ["dxf", "svg", "dwg", "ai", "eps", "pdf", "stl", "step", "stp", "3mf", "obj", "crv", "crv3d", "zip", "rar", "nc", "tap", "gcode"]
const MODOS: { v: Modo; t: string }[] = [
  { v: "madera", t: "En madera (automática)" },
  { v: "fondo_blanco", t: "Mi foto, fondo blanco (IA)" },
  { v: "escena", t: "Mi foto, en escena (IA)" },
  { v: "original", t: "Mi foto tal cual" },
]

const cabeceras = (): Record<string, string> => {
  try {
    const t = localStorage.getItem("medusa_auth_token")
    return t ? { authorization: `Bearer ${t}` } : {}
  } catch {
    return {}
  }
}

async function api<T>(ruta: string, cuerpo?: unknown, form?: FormData): Promise<T> {
  const r = await fetch(`/admin/hetna-subir-disenos${ruta}`, {
    method: cuerpo || form ? "POST" : "GET",
    credentials: "include",
    headers: form ? cabeceras() : { "Content-Type": "application/json", ...cabeceras() },
    body: form || (cuerpo ? JSON.stringify(cuerpo) : undefined),
  })
  const d = await r.json().catch(() => null)
  if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
  return d as T
}

const sinExt = (n: string) => n.replace(/\.[^.]+$/, "").trim()
const base = (n: string) => sinExt(n).toLowerCase()
const extDe = (n: string) => (n.split(".").pop() || "").toLowerCase()
/** Una carpeta junta, o un ZIP que trae varios diseños. */
const esPaquete = (it: Item) => it.paquete || it.datos.startsWith("Es un paquete")
const carpetaDe = (ruta: string) => ruta.split("/").slice(0, -1).join("/")
const esIa = (m: Modo) => m === "fondo_blanco" || m === "escena"

/** Lee lo que se soltó en la pantalla, entrando a las carpetas. */
async function deArrastre(dt: DataTransfer): Promise<ConRuta[]> {
  const raices = Array.from(dt.items).map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e)
  if (!raices.length) return Array.from(dt.files).map((f) => ({ f, ruta: f.name }))
  const salida: ConRuta[] = []
  const entrar = async (e: FileSystemEntry): Promise<void> => {
    if (e.isFile) {
      const f = await new Promise<File>((ok, mal) => (e as FileSystemFileEntry).file(ok, mal))
      salida.push({ f, ruta: e.fullPath.replace(/^\//, "") })
      return
    }
    const lector = (e as FileSystemDirectoryEntry).createReader()
    // El navegador entrega de 100 en 100: se pide hasta que ya no haya más
    for (;;) {
      const lote = await new Promise<FileSystemEntry[]>((ok, mal) => lector.readEntries(ok, mal))
      if (!lote.length) break
      for (const x of lote) await entrar(x)
    }
  }
  for (const e of raices) await entrar(e)
  return salida
}
const nuevoId = () => Math.random().toString(36).slice(2, 10)
const faqATexto = (f: { p: string; r: string }[]) => f.map((x) => `${x.p} | ${x.r}`).join("\n")
const textoAFaq = (t: string) =>
  t
    .split("\n")
    .map((l) => l.split("|"))
    .filter((p) => p.length >= 2 && p[0].trim() && p[1].trim())
    .map(([p, ...r]) => ({ p: p.trim(), r: r.join("|").trim() }))

function Contador({ n, min, max }: { n: number; min: number; max: number }) {
  const bien = n >= min && n <= max
  return <span style={{ fontSize: 11, fontWeight: 700, color: bien ? C.verde : C.ambar }}>{n} / {min}–{max} {bien ? "✓" : ""}</span>
}

export default function SubirDisenosPage() {
  const [cfg, setCfg] = useState<Config | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [modoGeneral, setModoGeneral] = useState<Modo>("madera")
  const [arrastrando, setArrastrando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [tono, setTono] = useState<Tono>("nogal")
  const [comoCarpeta, setComoCarpeta] = useState<ComoCarpeta>("sueltos")
  const [precioSuelto, setPrecioSuelto] = useState("")
  const [precioPaquete, setPrecioPaquete] = useState("")
  const [aviso, setAviso] = useState("")
  const entrada = useRef<HTMLInputElement>(null)
  const entradaCarpeta = useRef<HTMLInputElement>(null)
  const filaFotos = useRef<Promise<void>>(Promise.resolve())
  const ref = useRef<Item[]>([])
  ref.current = items

  useEffect(() => {
    api<Config>("").then(setCfg).catch(() => setCfg(null))
    entradaCarpeta.current?.setAttribute("webkitdirectory", "")
  }, [])
  // Si cierra la pestaña a medio trabajo se pierde lo que no se ha publicado
  const porPublicar = items.some((x) => x.estado !== "publicado")
  useEffect(() => {
    if (!porPublicar) return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", f)
    return () => window.removeEventListener("beforeunload", f)
  }, [porPublicar])

  const cambiar = (id: string, p: Partial<Item>) => {
    ref.current = ref.current.map((x) => (x.id === id ? { ...x, ...p } : x))
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)))
  }
  const cambiarFicha = (id: string, p: Partial<Ficha>) =>
    setItems((xs) => xs.map((x) => (x.id === id && x.ficha ? { ...x, ficha: { ...x.ficha, ...p } } : x)))

  const agregar = (lista: ConRuta[]) => {
    const permitidas = cfg?.extensiones || TODAS
    const imagenes = lista.filter((x) => IMAGEN.test(x.f.name))
    const disenos = lista.filter((x) => !IMAGEN.test(x.f.name) && permitidas.includes(extDe(x.f.name)))
    const omitidos = lista.length - imagenes.length - disenos.length
    setAviso(omitidos ? (omitidos === 1 ? "1 archivo no es diseño y no se agregó." : `${omitidos} archivos no son diseños y no se agregaron.`) : "")
    const usadas = new Set<File>()
    const nuevo = (nombre: string, archivos: File[], paquete: boolean, propia: File | null): Item => {
      if (propia) usadas.add(propia)
      const dibujable = archivos.some((a) => seDibuja(a.name))
      const modo: Modo = modoGeneral === "madera" ? (dibujable ? "madera" : "original") : propia ? modoGeneral : dibujable ? "madera" : modoGeneral
      return {
        id: nuevoId(), nombre, archivos, paquete, propia, fotos: [], tono, datos: "", modo,
        preview: propia && modo !== "madera" ? URL.createObjectURL(propia) : "",
        estado: "pendiente", paso: "", sku: "", storage_key: "", formato: "", imagen_url: "", extras_url: [], ficha: null,
        gratis: false, derechos: false, error: "", url: "", categoria: "", abierto: true,
      }
    }
    // Mismo nombre en la misma carpeta = el mismo diseño en varios formatos
    const grupos = new Map<string, ConRuta[]>()
    for (const d of disenos) {
      const k = `${carpetaDe(d.ruta)}/${base(d.f.name)}`
      grupos.set(k, [...(grupos.get(k) || []), d])
    }
    const porCarpeta = new Map<string, ConRuta[][]>()
    for (const g of grupos.values()) porCarpeta.set(carpetaDe(g[0].ruta), [...(porCarpeta.get(carpetaDe(g[0].ruta)) || []), g])
    const nuevos: Item[] = []
    for (const [carpeta, gs] of porCarpeta) {
      const armaPaquete = !!carpeta && gs.length > 1 && comoCarpeta !== "sueltos"
      if (armaPaquete) nuevos.push(nuevo(carpeta.split("/").pop()!, gs.flat().map((x) => x.f), true, null))
      if (armaPaquete && comoCarpeta === "paquete") continue
      for (const g of gs) {
        const img = imagenes.find((i) => !usadas.has(i.f) && carpetaDe(i.ruta) === carpeta && base(i.f.name) === base(g[0].f.name))
        nuevos.push(nuevo(sinExt(g[0].f.name), g.map((x) => x.f), false, img?.f || null))
      }
    }
    // Fotos sueltas (no de carpeta) sin archivo del mismo nombre: a los diseños que no tienen foto, en orden
    const todos = [...ref.current]
    for (const { f } of imagenes.filter((i) => !usadas.has(i.f) && !carpetaDe(i.ruta))) {
      const cabe = (x: Item) => !x.propia && !x.paquete && x.estado === "pendiente"
      const n = nuevos.find(cabe)
      const v = n ? null : todos.find(cabe)
      const con = { propia: f, modo: modoGeneral === "madera" ? ("original" as Modo) : modoGeneral, preview: URL.createObjectURL(f) }
      if (n) Object.assign(n, con)
      else if (v) todos[todos.indexOf(v)] = { ...v, ...con }
      else nuevos.push({ ...nuevo(sinExt(f.name), [], false, f), ...con })
    }
    ref.current = [...todos, ...nuevos]
    setItems(ref.current)
    for (const n of nuevos) if (n.modo === "madera") void hacerFotos(n.id)
  }

  /** Fotos en madera, de una en una para no ahogar la computadora. */
  const hacerFotos = (id: string, otraVez = false): Promise<void> => {
    const turno = filaFotos.current.then(async () => {
      const it = ref.current.find((x) => x.id === id)
      if (!it || it.modo !== "madera" || (it.fotos.length && !otraVez)) return
      const poner = (p: Partial<Item>) => cambiar(id, p)
      poner({ paso: "Haciendo fotos en madera…", error: "" })
      try {
        const r = await fotosDeDiseno(it.archivos, it.nombre, it.paquete, {
          tono: it.tono, giro: it.giro, avance: (p) => poner({ paso: `Haciendo fotos en madera… ${Math.round(p * 100)} %` }),
        })
        if (!r) throw new Error("De este formato no puedo hacer fotos. Agrega el DXF, PDF o STL con el mismo nombre, o una foto.")
        if (it.preview) URL.revokeObjectURL(it.preview)
        poner({ fotos: [r.portada, ...r.extras], datos: r.datos, giro: r.giro, preview: URL.createObjectURL(r.portada), imagen_url: "", extras_url: [], paso: "", error: r.aviso })
      } catch (e) {
        // Con foto propia se sigue adelante; sin ella hay que avisar
        if (it.propia) poner({ modo: "original", preview: URL.createObjectURL(it.propia), paso: "", error: `Usé tu foto: ${(e as Error).message}` })
        else poner({ paso: "", estado: it.ficha ? "listo" : "error", error: (e as Error).message })
      }
    })
    filaFotos.current = turno
    return turno
  }

  const mandarImagen = (f: File, modo: ModoFoto, contexto: string) => {
    const fd = new FormData()
    fd.append("imagen", f, f.name)
    fd.append("modo", modo)
    fd.append("contexto", contexto)
    return api<{ url: string }>("/imagen", undefined, fd)
  }

  /** Sube la portada y las demás fotos según lo elegido; guarda sus direcciones. */
  const subirImagenes = async (id: string) => {
    let it = ref.current.find((x) => x.id === id)!
    if (it.modo === "madera") {
      if (!it.fotos.length) await hacerFotos(id)
      it = ref.current.find((x) => x.id === id)!
    }
    const contexto = it.ficha?.titulo || it.nombre
    if (it.modo === "madera") {
      if (!it.fotos.length) throw new Error(it.error || "No se pudieron hacer las fotos.")
      const urls: string[] = []
      for (const [k, f] of it.fotos.entries()) {
        cambiar(id, { paso: `Subiendo foto ${k + 1} de ${it.fotos.length}…` })
        urls.push((await mandarImagen(f, "original", contexto)).url)
      }
      cambiar(id, { imagen_url: urls[0], extras_url: urls.slice(1) })
      return
    }
    if (!it.propia) throw new Error("Falta la foto o captura del diseño.")
    cambiar(id, { paso: esIa(it.modo) ? "Mejorando imagen con IA (hasta 1 min)…" : "Preparando imagen…" })
    cambiar(id, { imagen_url: (await mandarImagen(it.propia, it.modo, contexto)).url, extras_url: [] })
  }

  /** El archivo que recibe el comprador: tal cual, o un ZIP si son varios formatos o pesa mucho. */
  const armarEntrega = async (it: Item) => {
    const max = (cfg?.max_mb_archivo ?? 90) * 1024 * 1024
    let archivo = it.archivos[0]
    let formatos = it.archivos.map((a) => extDe(a.name))
    if (it.archivos.length > 1 || (extDe(archivo.name) === "stl" && archivo.size > 20 * 1024 * 1024)) {
      if (it.archivos.reduce((s, a) => s + a.size, 0) > 700 * 1024 * 1024) throw new Error("Son más de 700 MB juntos: divide la carpeta en paquetes más chicos.")
      cambiar(it.id, { paso: "Comprimiendo…" })
      archivo = await crearZip(it.archivos.map((a) => ({ nombre: a.name, datos: a })), `${it.nombre}.zip`)
    } else if (extDe(archivo.name) === "zip") {
      const dentro = (await leerZip(archivo).catch(() => [])).map((e) => extDe(e.nombre)).filter((e) => TODAS.includes(e))
      if (dentro.length) formatos = dentro
    }
    if (archivo.size > max) throw new Error(`Pesa ${Math.round(archivo.size / 1048576)} MB ya comprimido y el máximo es ${cfg?.max_mb_archivo ?? 90} MB. ${it.paquete ? "Divide la carpeta en paquetes más chicos." : "Reduce los triángulos del STL."}`)
    return { archivo, formatos: [...new Set(formatos)].map((x) => x.toUpperCase()).join(", ") }
  }

  const precioDe = (it: Item) => {
    const n = Number(esPaquete(it) ? precioPaquete : precioSuelto)
    return n > 0 ? Math.round(n) : null
  }

  /** Lo que la IA debe saber y no puede ver en la foto. */
  const notaPara = (it: Item) =>
    [
      it.datos,
      it.paquete ? `Incluye: ${[...new Set(it.archivos.map((a) => sinExt(a.name)))].slice(0, 12).join(", ")}.` : "",
      it.modo === "madera" ? "La foto es una representación digital en madera hecha a partir del archivo. Se vende sólo el archivo digital: no digas que incluye madera ni la pieza, y no afirmes de qué madera es." : "",
    ].filter(Boolean).join(" ")

  const pedirFicha = async (id: string, extra = "") => {
    const it = ref.current.find((x) => x.id === id)!
    const ficha = await api<Ficha>("/ficha", {
      imagen_url: it.imagen_url, nombre_archivo: it.paquete ? `Paquete ${it.nombre}` : it.nombre, formatos: it.formato, sku: it.sku, nota: `${notaPara(it)} ${extra}`.trim(),
    })
    const fijo = precioDe(it)
    return fijo ? { ...ficha, precio_mxn: fijo } : ficha
  }

  const preparar = async (id: string) => {
    const it = ref.current.find((x) => x.id === id)
    if (!it) return
    if (!it.archivos.length) return cambiar(id, { estado: "error", error: "Falta el archivo del diseño (DXF, STL, ZIP…). Arrástralo con el mismo nombre que la foto." })
    cambiar(id, { estado: "trabajando", error: "" })
    try {
      if (!it.imagen_url) await subirImagenes(id)
      if (!it.storage_key) {
        const { archivo, formatos } = await armarEntrega(ref.current.find((x) => x.id === id)!)
        cambiar(id, { paso: `Subiendo archivo (${Math.max(1, Math.round(archivo.size / 1048576))} MB)…` })
        const fd = new FormData()
        fd.append("archivo", archivo, archivo.name) // sin la ruta de la carpeta
        const r = await api<{ sku: string; storage_key: string }>("/archivo", undefined, fd)
        cambiar(id, { sku: r.sku, storage_key: r.storage_key, formato: formatos })
      }
      if (!it.ficha) {
        cambiar(id, { paso: "La IA está escribiendo la ficha…" })
        cambiar(id, { ficha: await pedirFicha(id) })
      }
      cambiar(id, { estado: "listo", paso: "" })
    } catch (e) {
      cambiar(id, { estado: "error", paso: "", error: (e as Error).message })
    }
  }

  const prepararTodo = async () => {
    setOcupado(true)
    for (const it of ref.current.filter((x) => x.estado === "pendiente" || x.estado === "error")) await preparar(it.id)
    setOcupado(false)
  }

  /** Cambia el tipo de foto, el tono o la posición de la pieza y la vuelve a hacer. */
  const rehacerImagen = async (id: string, p: Partial<Pick<Item, "modo" | "tono" | "giro">>) => {
    const antes = ref.current.find((x) => x.id === id)
    if (!antes) return
    const modo = p.modo || antes.modo
    if (modo !== "madera" && !antes.propia) return
    const yaSubida = !!antes.imagen_url
    cambiar(id, { ...p, error: "", ...(modo === "madera" || !antes.propia ? {} : { preview: URL.createObjectURL(antes.propia) }) })
    if (yaSubida) cambiar(id, { estado: "trabajando", imagen_url: "", extras_url: [] })
    try {
      if (modo === "madera") await hacerFotos(id, true)
      const it = ref.current.find((x) => x.id === id)!
      if (yaSubida && it.estado === "trabajando") {
        await subirImagenes(id)
        cambiar(id, { estado: it.ficha ? "listo" : "pendiente", paso: "" })
      }
    } catch (e) {
      cambiar(id, { estado: "error", paso: "", error: (e as Error).message })
    }
  }

  const rehacerFicha = async (id: string) => {
    const it = ref.current.find((x) => x.id === id)
    if (!it) return
    cambiar(id, { estado: "trabajando", paso: "La IA está escribiendo la ficha…", error: "" })
    try {
      cambiar(id, { ficha: await pedirFicha(id), estado: "listo", paso: "" })
    } catch (e) {
      cambiar(id, { estado: "listo", paso: "", error: (e as Error).message })
    }
  }

  /** Precio para todos los que ya tienen ficha y aún no se publican. */
  const ponerPrecio = (v: string, paquete: boolean) => {
    ;(paquete ? setPrecioPaquete : setPrecioSuelto)(v)
    const n = Math.round(Number(v))
    if (n > 0) setItems((xs) => xs.map((x) => (x.ficha && x.estado === "listo" && esPaquete(x) === paquete ? { ...x, ficha: { ...x.ficha, precio_mxn: n } } : x)))
  }

  const publicar = async (id: string) => {
    const it = ref.current.find((x) => x.id === id)
    if (!it?.ficha) return
    if (!it.imagen_url) return cambiar(id, { error: "Falta subir la foto: vuelve a elegirla." })
    if (!it.derechos) return cambiar(id, { error: "Marca la casilla de derechos antes de publicar." })
    cambiar(id, { estado: "publicando", error: "" })
    try {
      const r = await api<{ url: string; creado: boolean; categoria: string | null }>("/publicar", {
        ...it.ficha,
        sku: it.sku,
        archivo_storage_key: it.storage_key,
        imagen_url: it.imagen_url,
        imagenes_extra: it.extras_url,
        gratis: it.gratis,
        derechos_confirmados: true,
      })
      cambiar(id, { estado: "publicado", url: r.url, categoria: r.categoria || "", abierto: false })
    } catch (e) {
      cambiar(id, { estado: "listo", error: (e as Error).message })
    }
  }

  const publicarListos = async () => {
    setOcupado(true)
    for (const it of ref.current.filter((x) => x.estado === "listo" && x.derechos)) await publicar(it.id)
    setOcupado(false)
  }

  const quitar = (id: string) => {
    ref.current = ref.current.filter((x) => x.id !== id)
    setItems(ref.current)
  }

  const soltar = (e: DragEvent) => {
    e.preventDefault()
    setArrastrando(false)
    deArrastre(e.dataTransfer).then(agregar).catch(() => setAviso("No pude leer lo que soltaste. Usa el botón para elegir la carpeta."))
  }

  const cuenta = (e: Estado) => items.filter((x) => x.estado === e).length
  const listosConDerechos = items.filter((x) => x.estado === "listo" && x.derechos).length

  return (
    <div style={{ padding: 20, maxWidth: 1080, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px" }}>Subir diseños</h1>
      <p style={{ color: C.tenue, margin: "0 0 14px", fontSize: 14 }}>
        Arrastra archivos, una carpeta completa o un ZIP. Las fotos en madera se hacen solas y la IA escribe todo el SEO, la categoría y el precio; tú revisas y
        publicas. Los formatos con el mismo nombre (<b>mesa.dxf</b>, <b>mesa.dwg</b>, <b>mesa.pdf</b>) se juntan en un solo producto.
      </p>
      {cfg && (!cfg.ia_texto || !cfg.ia_imagen) && (
        <div style={{ ...caja, background: "#FFFAEB", borderColor: "#F0D58A", fontSize: 13 }}>
          {!cfg.ia_texto && <div>⚠ Sin IA de texto en el servidor (ANTHROPIC_API_KEY): la ficha se llena a mano.</div>}
          {!cfg.ia_imagen && <div>⚠ Sin IA de imágenes (FAL_KEY): sólo se puede subir la foto tal cual.</div>}
        </div>
      )}

      <div
        style={{ ...caja, border: `2px dashed ${arrastrando ? C.naranja : C.borde}`, background: arrastrando ? "#FDEEE1" : C.suave, textAlign: "center", padding: 28, cursor: "pointer" }}
        onDragOver={(e) => {
          e.preventDefault()
          setArrastrando(true)
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={soltar}
        onClick={() => entrada.current?.click()}
      >
        <div style={{ fontSize: 28 }}>📂</div>
        <div style={{ fontWeight: 700, marginTop: 4 }}>Arrastra aquí tus archivos o carpetas, o haz clic para elegir archivos</div>
        <div style={{ fontSize: 12.5, color: C.tenue, marginTop: 4 }}>
          Archivos: {"STL, DXF, DWG, SVG, PDF, AI, STEP, ZIP"}… hasta {cfg?.max_mb_archivo ?? 90} MB · Fotos: JPG, PNG o WebP
          hasta {cfg?.max_mb_imagen ?? 8} MB
        </div>
        <input ref={entrada} type="file" multiple style={{ display: "none" }} onChange={(e) => {
          agregar(Array.from(e.target.files || []).map((f) => ({ f, ruta: f.name })))
          e.target.value = ""
        }} />
      </div>
      <div style={{ ...caja, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
        <button type="button" style={botonClaro} onClick={() => entradaCarpeta.current?.click()}>📁 Elegir carpeta</button>
        <input ref={entradaCarpeta} type="file" multiple style={{ display: "none" }} onChange={(e) => {
          agregar(Array.from(e.target.files || []).map((f) => ({ f, ruta: f.webkitRelativePath || f.name })))
          e.target.value = ""
        }} />
        <label>
          Una carpeta se sube como:{" "}
          <select style={{ ...campo, width: "auto", display: "inline-block" }} value={comoCarpeta} onChange={(e) => setComoCarpeta(e.target.value as ComoCarpeta)}>
            <option value="sueltos">Cada diseño por separado</option>
            <option value="paquete">Un solo paquete</option>
            <option value="ambos">Las dos cosas</option>
          </select>
        </label>
        <label>
          Precio por diseño{" "}
          <input style={{ ...campo, width: 118, display: "inline-block" }} type="number" min={0} placeholder="Automático" value={precioSuelto} onChange={(e) => ponerPrecio(e.target.value, false)} />
        </label>
        <label>
          Precio por paquete{" "}
          <input style={{ ...campo, width: 118, display: "inline-block" }} type="number" min={0} placeholder="Automático" value={precioPaquete} onChange={(e) => ponerPrecio(e.target.value, true)} />
        </label>
        {aviso && <span style={{ color: C.ambar }}>{aviso}</span>}
      </div>

      {items.length > 0 && (
        <div style={{ ...caja, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ fontSize: 13 }}>
            Fotos:{" "}
            <select style={{ ...campo, width: "auto", display: "inline-block" }} value={modoGeneral} onChange={(e) => {
              const m = e.target.value as Modo
              setModoGeneral(m)
              for (const x of ref.current) if (x.estado === "pendiente" && x.modo !== m && (m === "madera" ? x.archivos.some((a) => seDibuja(a.name)) : x.propia)) void rehacerImagen(x.id, { modo: m })
            }}>
              {MODOS.map((m) => (
                <option key={m.v} value={m.v} disabled={esIa(m.v) && cfg?.ia_imagen === false}>{m.t}</option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 13 }}>
            Madera:{" "}
            <select style={{ ...campo, width: "auto", display: "inline-block" }} value={tono} onChange={(e) => {
              const t = e.target.value as Tono
              setTono(t)
              for (const x of ref.current) if (x.estado === "pendiente" && x.modo === "madera" && x.tono !== t) void rehacerImagen(x.id, { tono: t })
            }}>
              {TONOS.map((t) => (
                <option key={t.v} value={t.v}>{t.t}</option>
              ))}
            </select>
          </label>
          <span style={{ fontSize: 13, color: C.tenue }}>
            {items.length} en la lista · {cuenta("listo")} listos · {cuenta("publicado")} publicados{cuenta("error") ? ` · ${cuenta("error")} con error` : ""}
          </span>
          <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button type="button" style={botonClaro} disabled={ocupado || !items.some((x) => x.estado === "pendiente" || x.estado === "error")} onClick={() => void prepararTodo()}>
              {ocupado ? "Trabajando…" : "1. Preparar todo con IA"}
            </button>
            <button type="button" style={boton} disabled={ocupado || !listosConDerechos} onClick={() => void publicarListos()}>
              2. Publicar {listosConDerechos || ""} listos
            </button>
          </span>
        </div>
      )}

      {items.map((it) => (
        <div key={it.id} style={{ ...caja, borderColor: it.estado === "publicado" ? "#A6D8B5" : it.estado === "error" ? "#F3B7B0" : C.borde }}>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div style={{ width: 132, flexShrink: 0 }}>
              {it.imagen_url || it.preview ? (
                <img src={it.imagen_url || it.preview} alt="" style={{ width: 132, height: 132, objectFit: "cover", borderRadius: 10, border: `1px solid ${C.borde}`, background: "#fff" }} />
              ) : (
                <div style={{ width: 132, height: 132, borderRadius: 10, background: C.suave, display: "grid", placeItems: "center", fontSize: 12, color: C.tenue }}>Sin foto</div>
              )}
              {it.estado !== "publicado" && (it.propia || it.fotos.length > 0) && (
                <fieldset disabled={!!it.paso || it.estado === "publicando"} style={{ border: 0, padding: 0, margin: "6px 0 0", display: "grid", gap: 4 }}>
                  {it.propia && (
                    <select aria-label="Tipo de foto" style={{ ...campo, fontSize: 12 }} value={it.modo} onChange={(e) => void rehacerImagen(it.id, { modo: e.target.value as Modo })}>
                      {MODOS.map((m) => (
                        <option key={m.v} value={m.v} disabled={(esIa(m.v) && cfg?.ia_imagen === false) || (m.v === "madera" && !it.archivos.some((a) => seDibuja(a.name)))}>{m.t}</option>
                      ))}
                    </select>
                  )}
                  {it.modo === "madera" && (
                    <select aria-label="Tono de madera" style={{ ...campo, fontSize: 12 }} value={it.tono} onChange={(e) => void rehacerImagen(it.id, { tono: e.target.value as Tono })}>
                      {TONOS.map((t) => (
                        <option key={t.v} value={t.v}>{t.t}</option>
                      ))}
                    </select>
                  )}
                  {it.modo === "madera" && it.giro && (
                    <div style={{ display: "flex", gap: 4 }}>
                      {(["girar", "voltear"] as const).map((g) => (
                        <button key={g} type="button" style={{ ...botonClaro, padding: "6px 4px", fontSize: 12, flex: 1 }} title={g === "girar" ? "Un cuarto de vuelta sobre la mesa" : "Un cuarto de vuelta hacia el frente"}
                          onClick={() => void rehacerImagen(it.id, { giro: girarPieza(it.giro!, g) })}>{g === "girar" ? "Girar" : "Voltear"}</button>
                      ))}
                    </div>
                  )}
                </fieldset>
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <b style={{ fontSize: 15 }}>{it.ficha?.titulo || it.nombre}</b>
                {it.formato && <span style={{ fontSize: 11, background: C.suave, border: `1px solid ${C.borde}`, borderRadius: 999, padding: "1px 8px" }}>{it.formato}</span>}
                {it.sku && <span style={{ fontSize: 11, color: C.tenue }}>{it.sku}</span>}
                <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: it.estado === "publicado" ? C.verde : it.estado === "error" ? C.rojo : C.tenue }}>
                  {it.estado === "pendiente" && (it.paso ? `⏳ ${it.paso}` : "Pendiente")}
                  {it.estado === "trabajando" && `⏳ ${it.paso}`}
                  {it.estado === "listo" && "Listo para revisar"}
                  {it.estado === "publicando" && "⏳ Publicando…"}
                  {it.estado === "publicado" && "✓ Publicado"}
                  {it.estado === "error" && "Error"}
                </span>
              </div>
              <div style={{ fontSize: 12, color: C.tenue, marginTop: 2 }}>
                {it.paquete ? `📦 Paquete: ${it.archivos.length} archivos` : it.archivos.length ? it.archivos.map((a) => a.name).join(" + ") : "⚠ Falta el archivo del diseño"}
                {it.datos && ` · ${it.datos}`}
                {!it.propia && !it.fotos.length && !it.paso && !it.imagen_url && " · ⚠ Falta la foto"}
              </div>
              {it.fotos.length > 1 && it.modo === "madera" && it.estado !== "publicado" && <p style={{ fontSize: 12, color: C.tenue, margin: "4px 0 0" }}>{it.fotos.length} fotos listas para la publicación</p>}
              {it.error && <p style={{ color: it.estado === "error" ? C.rojo : C.ambar, fontSize: 13, margin: "6px 0 0" }}>{it.error}</p>}
              {it.estado === "publicado" && (
                <p style={{ margin: "6px 0 0", fontSize: 13 }}>
                  Ya está a la venta: <a href={it.url} target="_blank" rel="noreferrer" style={{ color: C.naranja, fontWeight: 700 }}>{it.url}</a>
                  {it.categoria && ` · Categoría: ${it.categoria}`}
                </p>
              )}
              {it.estado === "pendiente" && (
                <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                  <button type="button" style={botonClaro} onClick={() => void preparar(it.id)}>Preparar con IA</button>
                  <button type="button" style={{ ...botonClaro, color: C.rojo }} onClick={() => quitar(it.id)}>Quitar</button>
                </div>
              )}
              {it.estado === "error" && !it.ficha && (
                <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                  <button type="button" style={botonClaro} onClick={() => void preparar(it.id)}>Reintentar</button>
                  <button type="button" style={{ ...botonClaro, color: C.rojo }} onClick={() => quitar(it.id)}>Quitar</button>
                </div>
              )}
            </div>
          </div>

          {it.ficha && it.estado !== "publicado" && (
            <div style={{ marginTop: 14, borderTop: `1px solid ${C.borde}`, paddingTop: 12 }}>
              {it.ficha.nota && <p style={{ fontSize: 13, color: C.ambar, margin: "0 0 10px" }}>📝 {it.ficha.nota}</p>}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span style={etiqueta}>Título en la tienda</span>
                  <input style={campo} value={it.ficha.titulo} onChange={(e) => cambiarFicha(it.id, { titulo: e.target.value })} />
                </label>
                <label>
                  <span style={etiqueta}>Título SEO (Google) <Contador n={it.ficha.titulo_seo.length} min={45} max={60} /></span>
                  <input style={campo} value={it.ficha.titulo_seo} onChange={(e) => cambiarFicha(it.id, { titulo_seo: e.target.value })} />
                </label>
                <label>
                  <span style={etiqueta}>Palabra clave principal</span>
                  <input style={campo} value={it.ficha.keyword_principal} onChange={(e) => cambiarFicha(it.id, { keyword_principal: e.target.value })} />
                </label>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span style={etiqueta}>Meta descripción (Google) <Contador n={it.ficha.meta_description.length} min={120} max={160} /></span>
                  <input style={campo} value={it.ficha.meta_description} onChange={(e) => cambiarFicha(it.id, { meta_description: e.target.value })} />
                </label>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span style={etiqueta}>Descripción corta</span>
                  <input style={campo} value={it.ficha.descripcion_corta} onChange={(e) => cambiarFicha(it.id, { descripcion_corta: e.target.value })} />
                </label>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span style={etiqueta}>Descripción</span>
                  <textarea style={{ ...campo, minHeight: 110 }} value={it.ficha.descripcion_larga} onChange={(e) => cambiarFicha(it.id, { descripcion_larga: e.target.value })} />
                </label>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span style={etiqueta}>Qué incluye / características (separadas por ;)</span>
                  <input style={campo} value={it.ficha.caracteristicas} onChange={(e) => cambiarFicha(it.id, { caracteristicas: e.target.value })} />
                </label>
                <label>
                  <span style={etiqueta}>Etiquetas (separadas por coma)</span>
                  <input style={campo} value={it.ficha.tags} onChange={(e) => cambiarFicha(it.id, { tags: e.target.value })} />
                </label>
                <label>
                  <span style={etiqueta}>Categoría</span>
                  <select style={campo} value={it.ficha.subcategoria} onChange={(e) => cambiarFicha(it.id, { subcategoria: e.target.value })}>
                    <option value="">Diseños digitales (general)</option>
                    {(cfg?.subcategorias || []).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span style={etiqueta}>Precio (MXN)</span>
                  <input style={campo} type="number" min={0} disabled={it.gratis} value={it.gratis ? 0 : it.ficha.precio_mxn}
                    onChange={(e) => cambiarFicha(it.id, { precio_mxn: Number(e.target.value) })} />
                  <label style={{ fontSize: 12, display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
                    <input type="checkbox" checked={it.gratis} onChange={(e) => cambiar(it.id, { gratis: e.target.checked })} /> Gratis (descarga con cuenta)
                  </label>
                </label>
                <label>
                  <span style={etiqueta}>Licencia</span>
                  <select style={campo} value={it.ficha.licencia} onChange={(e) => cambiarFicha(it.id, { licencia: e.target.value as Licencia })}>
                    <option value="personal">Personal (uso propio)</option>
                    <option value="comercial_limitada">Comercial limitada (puede vender piezas)</option>
                    <option value="comercial_ampliada">Comercial ampliada</option>
                  </select>
                </label>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span style={etiqueta}>Preguntas frecuentes (una por línea: pregunta | respuesta)</span>
                  <textarea key={`faq-${it.id}-${it.ficha.faq.map((f) => f.p).join("|")}`} style={{ ...campo, minHeight: 70 }} defaultValue={faqATexto(it.ficha.faq)} onBlur={(e) => cambiarFicha(it.id, { faq: textoAFaq(e.target.value) })} />
                </label>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span style={etiqueta}>Dirección en la tienda</span>
                  <input style={campo} value={it.ficha.handle} onChange={(e) => cambiarFicha(it.id, { handle: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} />
                </label>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
                <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center", fontWeight: 600 }}>
                  <input type="checkbox" checked={it.derechos} onChange={(e) => cambiar(it.id, { derechos: e.target.checked, error: "" })} />
                  Este diseño es mío (o tengo derecho a venderlo)
                </label>
                <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                  <button type="button" style={botonClaro} disabled={it.estado !== "listo"} onClick={() => void rehacerFicha(it.id)}>Rehacer texto con IA</button>
                  <button type="button" style={boton} disabled={it.estado !== "listo" || !it.derechos} onClick={() => void publicar(it.id)}>Publicar</button>
                </span>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export const config = {
  label: "Subir diseños",
  nested: "/recursos",
  icon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V4M7 9l5-5 5 5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </svg>
  ),
}
