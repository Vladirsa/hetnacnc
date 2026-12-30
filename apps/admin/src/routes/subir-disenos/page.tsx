// Dashboard > Subir diseños: la forma fácil de dar de alta los diseños digitales
// de HETNA: un archivo, muchos, una carpeta completa o un ZIP.
//   1. Arrastra (STL, DXF, DWG, SVG, PDF, ZIP…). Los formatos con el mismo nombre
//      (mesa.dxf + mesa.dwg + mesa.pdf) son UN producto. Una carpeta puede subirse
//      como diseños sueltos, como un solo paquete, o las dos cosas: la tienda los liga sola.
//   2. Las fotos se hacen solas en madera, aquí en el navegador (lib/fotos-diseno.ts).
//      También se puede usar una foto propia del mismo nombre (mesa.jpg).
//   3. "Preparar": sube el archivo al almacenamiento privado y la IA escribe la ficha
//      completa: título SEO, descripción, etiquetas, FAQ, categoría y precio (o el
//      precio que se ponga arriba para todos).
//   4. Revisa, di de dónde salió el diseño y "Publicar": queda a la venta con descarga
//      automática. O "Guardar borrador" para publicarlo después.
// La lista se guarda en este navegador (lib/lista-guardada.ts): si se cierra la página
// sigue donde se quedó. Antes de subir se revisa si el archivo ya está en la tienda.
// Backend: /admin/hetna-subir-disenos (packages/api/src/lib/subir-disenos.ts).
import { useEffect, useRef, useState } from "react"
import type { CSSProperties, DragEvent } from "react"

import { fotosDeDiseno, seDibuja } from "../../lib/fotos-diseno"
import { COLUMNAS_360, CUADROS_360, girarPieza, TONOS, vuelta360, type PiezaStl, type Tono } from "../../lib/fotos-stl"
import { huellasDeArchivos } from "../../lib/huellas"
import { apartarLista, guardarArchivos, guardarDatos, leerLista, olvidar } from "../../lib/lista-guardada"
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
type Estado = "pendiente" | "trabajando" | "repetido" | "listo" | "publicando" | "publicado" | "borrador" | "error"
type Origen = "" | "propio" | "licencia" | "nose"
type Borrador = { id: string; sku: string; titulo: string; imagen: string | null; origen: Origen | null; detalle: string | null; comprobante: boolean; creado: string }
type Item = {
  id: string
  nombre: string
  archivos: File[] // los formatos del mismo diseño, o todo lo de la carpeta si es paquete
  paquete: boolean
  propia: File | null // foto que subió el dueño
  fotos: File[] // hechas aquí: portada y las demás
  tono: Tono
  giro?: PiezaStl["giro"]
  hoja360: File | null // vista 360 hecha aquí
  url360: string // ya subida
  repetido_sku: string // el que ya está en la tienda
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
  origen: Origen
  origen_detalle: string
  comprobante_key: string
  nombres: string[] // de los archivos, por si ya no están en la computadora
  huellas: string[]
  contiene: string[] // paquete: la huella de cada archivo que trae
  piezas: number
  grupo: string // los que vienen de la misma carpeta
  permitido: boolean // el dueño dijo "subir de todos modos"
  orden: number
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
  // Mientras se publica una versión nueva, la pantalla cambia minutos antes que el servidor
  const ocupado = r.status === 502 || r.status === 503 || r.status === 504 || (r.status === 404 && !d?.message)
  if (!r.ok) throw new Error(d?.message || (ocupado ? "El servidor se está actualizando. Espera 5 minutos y toca «Reintentar»; no se perdió nada." : r.status === 413 ? "El servidor no aceptó el archivo por su tamaño. Recarga la página con Ctrl + F5 y vuelve a intentar." : `Error ${r.status}`))
  return d as T
}

// Igual que MB_PARTE en packages/api/src/lib/subida-por-partes.ts
const PARTE = 8 * 1024 * 1024
/** Sube el archivo; los grandes, en pedazos de 8 MB para que ninguna puerta de entrada los rechace. */
async function mandarArchivo(archivo: File, avance: (p: number) => void) {
  type Guardado = { sku: string; storage_key: string }
  const total = Math.ceil(archivo.size / PARTE)
  const subida = crypto.randomUUID()
  if (total <= 1) {
    const fd = new FormData()
    fd.append("archivo", archivo, archivo.name) // sin la ruta de la carpeta
    return api<Guardado>("/archivo", undefined, fd)
  }
  for (let i = 0; ; i++) {
    const fd = new FormData()
    fd.append("archivo", archivo.slice(i * PARTE, (i + 1) * PARTE), "parte.bin")
    for (const [k, v] of Object.entries({ subida, parte: i, total, bytes: archivo.size, nombre: archivo.name })) fd.append(k, String(v))
    const mandar = () => api<Guardado>("/archivo-parte", undefined, fd)
    const ultima = i === total - 1
    // Un tropiezo de internet no tira toda la subida. La última no se repite sola: ahí ya se guardó.
    const r = ultima ? await mandar() : await mandar().catch(() => new Promise((ok) => setTimeout(ok, 2000)).then(mandar))
    avance((i + 1) / total)
    if (ultima) return r
  }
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
const terminado = (e: Estado) => e === "publicado" || e === "borrador"
/** Lo mismo que pide el servidor para poner a la venta (lib/origen-disenos.ts > revisarOrigen). */
const origenListo = (x: { origen: Origen; origen_detalle: string }) => x.origen === "propio" || (x.origen === "licencia" && x.origen_detalle.trim().length >= 5)

/** Lo que se guarda de cada diseño. Ya subido, sus archivos no hacen falta. */
type Pesados = Pick<Item, "archivos" | "propia" | "fotos" | "hoja360">
const separar = (it: Item): { datos: Omit<Item, keyof Pesados | "preview">; pesados: Pesados | null } => {
  const { archivos, propia, fotos, hoja360, ...resto } = it
  const datos: Omit<Item, keyof Pesados | "preview"> & { preview?: string } = { ...resto }
  delete datos.preview // es una dirección de esta pestaña: no sirve después
  return { datos, pesados: it.storage_key && it.imagen_url ? null : { archivos, propia, fotos, hoja360 } }
}
const mandarComprobante = async (f: File, sku: string) => {
  const fd = new FormData()
  fd.append("comprobante", f, f.name)
  fd.append("sku", sku)
  return (await api<{ comprobante_key: string }>("/comprobante", undefined, fd)).comprobante_key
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

/** Botón "Ver en 360" y su ventana: se arrastra para girar, igual que en la tienda (Giro360.tsx). */
function Ver360({ hoja, titulo }: { hoja: File; titulo: string }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const arrastre = useRef<{ x: number; cuadro: number } | null>(null)
  const [url, setUrl] = useState("")
  const [cuadro, setCuadro] = useState(0)
  const poner = (n: number) => setCuadro(((n % CUADROS_360) + CUADROS_360) % CUADROS_360)
  const abrir = () => {
    setUrl(URL.createObjectURL(hoja))
    dialogo.current?.showModal()
  }
  const cerrar = () => {
    if (url) URL.revokeObjectURL(url)
    setUrl("")
  }
  const fin = COLUMNAS_360 - 1
  return (
    <>
      <button type="button" style={{ ...botonClaro, width: "100%", marginTop: 6, padding: "7px 4px", fontSize: 12.5 }} onClick={abrir}>↻ Ver en 360</button>
      <dialog ref={dialogo} onClose={cerrar} aria-label={`Vista 360 de ${titulo}`} style={{ border: 0, borderRadius: 14, padding: 16, width: "min(560px, 94vw)", background: "#fff", color: "#1E2329" }}>
        <div
          role="slider" tabIndex={0} aria-label="Girar la pieza" aria-valuemin={0} aria-valuemax={350} aria-valuenow={cuadro * 10}
          style={{
            width: "100%", aspectRatio: "1", cursor: "grab", touchAction: "none", userSelect: "none",
            backgroundImage: url ? `url("${url}")` : undefined, backgroundSize: `${COLUMNAS_360 * 100}% ${COLUMNAS_360 * 100}%`,
            backgroundPosition: `${((cuadro % COLUMNAS_360) / fin) * 100}% ${(Math.floor(cuadro / COLUMNAS_360) / fin) * 100}%`,
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            arrastre.current = { x: e.clientX, cuadro }
          }}
          onPointerMove={(e) => arrastre.current && poner(arrastre.current.cuadro - Math.round((e.clientX - arrastre.current.x) / 12))}
          onPointerUp={() => (arrastre.current = null)}
          onPointerCancel={() => (arrastre.current = null)}
          onKeyDown={(e) => (e.key === "ArrowRight" || e.key === "ArrowLeft") && poner(cuadro + (e.key === "ArrowRight" ? 1 : -1))}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 10, fontSize: 13 }}>
          <span>↔ Arrastra para girar. Así la verá el cliente.</span>
          <button type="button" style={boton} onClick={() => dialogo.current?.close()}>Cerrar</button>
        </div>
      </dialog>
    </>
  )
}

/** De dónde salió el diseño. Se guarda en privado: no se ve en la tienda. */
function PreguntaOrigen({ origen, detalle, comprobante, alCambiar, alSubir }: {
  origen: Origen
  detalle: string
  comprobante: boolean
  alCambiar: (p: { origen?: Origen; origen_detalle?: string }) => void
  alSubir: (f: File) => Promise<void>
}) {
  const [aviso, setAviso] = useState("")
  return (
    <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", background: C.suave, borderRadius: 10, padding: 12 }}>
      <label>
        <span style={etiqueta}>¿De dónde salió este diseño?</span>
        <select style={campo} value={origen} onChange={(e) => alCambiar({ origen: e.target.value as Origen })}>
          <option value="">Elige una opción…</option>
          <option value="propio">Lo diseñé yo (o mi taller)</option>
          <option value="licencia">Es de otra persona y tengo permiso para venderlo</option>
          <option value="nose">No sé / lo compré o descargué</option>
        </select>
      </label>
      {origen === "licencia" && (
        <>
          <label>
            <span style={etiqueta}>¿De quién es y dónde está el permiso?</span>
            <input style={campo} placeholder="Autor, página y fecha" value={detalle} onChange={(e) => alCambiar({ origen_detalle: e.target.value })} />
          </label>
          <label>
            <span style={etiqueta}>Comprobante (opcional): PDF o foto {comprobante && <b style={{ color: C.verde }}>✓ guardado</b>}</span>
            <input style={campo} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ""
              if (!f) return
              setAviso("Guardando…")
              alSubir(f).then(() => setAviso("")).catch((x: Error) => setAviso(x.message))
            }} />
            {aviso && <span style={{ fontSize: 12, color: C.ambar }}>{aviso}</span>}
          </label>
        </>
      )}
      {origen === "nose" && (
        <p style={{ fontSize: 12.5, color: C.ambar, margin: 0, alignSelf: "center" }}>
          Se puede guardar como borrador, no vender. Comprar o descargar un archivo casi nunca da permiso para revenderlo: busca la licencia y publícalo después.
        </p>
      )}
    </div>
  )
}

/** Un borrador ya guardado en el servidor, listo para publicarse cuando se sepa su origen. */
function FilaBorrador({ b }: { b: Borrador }) {
  const [o, setO] = useState({ origen: (b.origen || "") as Origen, origen_detalle: b.detalle || "" })
  const [llave, setLlave] = useState("")
  const [estado, setEstado] = useState("")
  const [url, setUrl] = useState("")
  const publicar = async () => {
    setEstado("Publicando…")
    try {
      setUrl((await api<{ url: string }>("/borradores", { sku: b.sku, ...o, comprobante_key: llave || undefined, derechos_confirmados: true })).url)
      setEstado("")
    } catch (e) {
      setEstado((e as Error).message)
    }
  }
  const verComprobante = () => {
    const v = window.open("", "_blank") // se abre ya: después de esperar, el navegador la bloquearía
    api<{ url: string }>(`/comprobante?sku=${encodeURIComponent(b.sku)}`)
      .then((r) => v && (v.location.href = r.url))
      .catch((e: Error) => {
        v?.close()
        setEstado(e.message)
      })
  }
  return (
    <div style={{ borderTop: `1px solid ${C.borde}`, padding: "12px 0", display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
      {b.imagen && <img src={b.imagen} alt="" loading="lazy" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: `1px solid ${C.borde}` }} />}
      <div style={{ flex: 1, minWidth: 240 }}>
        <b style={{ fontSize: 14 }}>{b.titulo}</b> <span style={{ fontSize: 11, color: C.tenue }}>{b.sku}</span>
        {url ? (
          <p style={{ margin: "4px 0 0", fontSize: 13, color: C.verde }}>✓ Ya está a la venta: <a href={url} target="_blank" rel="noreferrer">{url}</a></p>
        ) : (
          <>
            <div style={{ marginTop: 6 }}>
              <PreguntaOrigen origen={o.origen} detalle={o.origen_detalle} comprobante={b.comprobante || !!llave} alCambiar={(p) => setO((x) => ({ ...x, ...p }))}
                alSubir={async (f) => setLlave(await mandarComprobante(f, b.sku))} />
            </div>
            <div style={{ marginTop: 8, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" style={{ ...boton, opacity: origenListo(o) ? 1 : 0.5 }} disabled={!origenListo(o) || estado === "Publicando…"} onClick={() => void publicar()}>Publicar</button>
              <a href={`/dashboard/products/${b.id}`} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: C.naranja }}>Ver o editar</a>
              {b.comprobante && <button type="button" style={botonClaro} onClick={verComprobante}>Ver comprobante</button>}
              {estado && <span style={{ fontSize: 13, color: C.ambar }}>{estado}</span>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function SubirDisenosPage() {
  const [cfg, setCfg] = useState<Config | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [modoGeneral, setModoGeneral] = useState<Modo>("madera")
  const [arrastrando, setArrastrando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [tono, setTono] = useState<Tono>("nogal")
  const [comoCarpeta, setComoCarpeta] = useState<ComoCarpeta>(() => {
    try {
      const v = localStorage.getItem("hetna_subir_carpeta")
      return v === "sueltos" || v === "paquete" ? v : "ambos"
    } catch {
      return "ambos"
    }
  })
  const [precioSuelto, setPrecioSuelto] = useState("")
  const [precioPaquete, setPrecioPaquete] = useState("")
  const [aviso, setAviso] = useState("")
  const [recuperados, setRecuperados] = useState(0)
  const [sinGuardar, setSinGuardar] = useState("")
  const [borradores, setBorradores] = useState<Borrador[]>([])
  const [verBorradores, setVerBorradores] = useState(false)
  const guardando = useRef(false) // esta pestaña es la que guarda la lista
  const vivo = useRef(true)
  const recuperado = useRef(false)
  const guardados = useRef(new Map<string, { it: Item; pesados: string }>())
  const filaGuardar = useRef<Promise<void>>(Promise.resolve())
  const entrada = useRef<HTMLInputElement>(null)
  const entradaCarpeta = useRef<HTMLInputElement>(null)
  const filaFotos = useRef<Promise<void>>(Promise.resolve())
  const turnos = useRef(new Map<string, Promise<void>>())
  const contador = useRef(0)
  const ref = useRef<Item[]>([])
  ref.current = items

  const cargarBorradores = () => api<{ borradores: Borrador[] }>("/borradores").then((r) => setBorradores(r.borradores)).catch(() => {})

  /** Cambia sólo cuando cambian los archivos: así no se vuelven a escribir por corregir un texto. */
  const marca = (it: Item) => {
    const { pesados: p } = separar(it)
    return p ? [...p.archivos, p.propia, ...p.fotos, p.hoja360].map((f) => (f ? `${f.name}:${f.size}:${f.lastModified}` : "-")).join("|") : ""
  }

  /** Trae la lista que quedó de la vez pasada y sigue con las fotos que faltaban. */
  const recuperar = async () => {
    try {
      if (!(await apartarLista())) return setSinGuardar("Esta pantalla ya está abierta en otra pestaña. Lo que agregues aquí no se guarda si la cierras.")
      const lista = (await leerLista<Omit<Item, keyof Pesados | "preview">, Pesados>()).map(({ datos, archivos }): Item => {
        const p = archivos || { archivos: [], propia: null, fotos: [], hoja360: null }
        const foto = datos.modo === "madera" ? p.fotos[0] : p.propia
        // Lo que estaba a medias vuelve al último paso completo
        const estado: Estado = datos.estado === "trabajando" ? (datos.ficha && datos.imagen_url ? "listo" : "pendiente") : datos.estado === "publicando" ? "listo" : datos.estado
        return { ...datos, ...p, hoja360: p.hoja360 || null, url360: datos.url360 || "", contiene: datos.contiene || [], piezas: datos.piezas || 0, grupo: datos.grupo || "", repetido_sku: datos.repetido_sku || "", preview: foto ? URL.createObjectURL(foto) : "", estado, paso: "" }
      })
      lista.sort((a, b) => a.orden - b.orden)
      for (const it of lista) guardados.current.set(it.id, { it, pesados: marca(it) })
      guardando.current = true
      ref.current = [...lista, ...ref.current]
      setItems(ref.current)
      setRecuperados(lista.length)
      for (const it of lista) {
        if (it.modo !== "madera" || it.imagen_url || !it.archivos.length) continue
        const falta360 = !it.hoja360 && !it.paquete && it.archivos.some((a) => extDe(a.name) === "stl")
        if (!it.fotos.length || falta360) void hacerFotos(it.id, true)
      }
    } catch {
      setSinGuardar("Este navegador no deja guardar la lista: si cierras la página se pierde lo que no se haya publicado.")
    }
  }
  const guardarLista = async () => {
    if (!guardando.current) return
    const vivos = ref.current.filter((x) => !terminado(x.estado))
    for (const id of [...guardados.current.keys()]) {
      if (vivos.some((x) => x.id === id)) continue
      await olvidar(id)
      guardados.current.delete(id)
    }
    for (const it of vivos) {
      const antes = guardados.current.get(it.id)
      if (antes?.it === it) continue
      const { datos, pesados } = separar(it)
      const m = marca(it)
      await guardarDatos(it.id, datos)
      if (antes?.pesados !== m) {
        try {
          await guardarArchivos(it.id, pesados)
        } catch {
          setSinGuardar("No cupieron todos los archivos en la memoria del navegador. Si cierras la página, la lista sigue aquí, pero tendrás que arrastrar otra vez los archivos que falten.")
        }
      }
      guardados.current.set(it.id, { it, pesados: m })
    }
  }
  useEffect(() => {
    const t = setTimeout(() => {
      filaGuardar.current = filaGuardar.current.then(guardarLista).catch(() => setSinGuardar("No se pudo guardar la lista en este navegador."))
    }, 400)
    return () => clearTimeout(t)
  }, [items, recuperados])

  useEffect(() => {
    api<Config>("").then(setCfg).catch(() => setCfg(null))
    void cargarBorradores()
    entradaCarpeta.current?.setAttribute("webkitdirectory", "")
    vivo.current = true
    if (!recuperado.current) void recuperar()
    recuperado.current = true
    // Al salir a otra pantalla del panel: se detiene la fila y se guarda lo último
    return () => {
      vivo.current = false
      filaGuardar.current = filaGuardar.current.then(guardarLista).catch(() => {})
    }
    // Sólo al abrir la pantalla
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Se avisa antes de cerrar si algo se está subiendo, o si la lista no se está guardando
  const avisarCierre = items.some((x) => x.estado === "trabajando" || x.estado === "publicando" || (!!sinGuardar && !terminado(x.estado)))
  useEffect(() => {
    if (!avisarCierre) return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", f)
    return () => window.removeEventListener("beforeunload", f)
  }, [avisarCierre])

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
        id: nuevoId(), nombre, archivos, paquete, propia, fotos: [], hoja360: null, url360: "", repetido_sku: "", tono, datos: "", modo,
        preview: propia && modo !== "madera" ? URL.createObjectURL(propia) : "",
        estado: "pendiente", paso: "", sku: "", storage_key: "", formato: "", imagen_url: "", extras_url: [], ficha: null,
        gratis: false, origen: "", origen_detalle: "", comprobante_key: "", nombres: archivos.map((a) => a.name), huellas: [], contiene: [], piezas: 0, grupo: "", permitido: false, orden: Date.now() + ref.current.length / 1000 + ++contador.current / 1e6, error: "", url: "", categoria: "", abierto: true,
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
      const desde = nuevos.length
      const grupo = carpeta && gs.length > 1 ? nuevoId() : ""
      const armaPaquete = !!carpeta && gs.length > 1 && comoCarpeta !== "sueltos"
      if (armaPaquete) nuevos.push(nuevo(carpeta.split("/").pop()!, gs.flat().map((x) => x.f), true, null))
      for (const g of armaPaquete && comoCarpeta === "paquete" ? [] : gs) {
        const img = imagenes.find((i) => !usadas.has(i.f) && carpetaDe(i.ruta) === carpeta && base(i.f.name) === base(g[0].f.name))
        nuevos.push(nuevo(sinExt(g[0].f.name), g.map((x) => x.f), false, img?.f || null))
      }
      for (const n of nuevos.slice(desde)) n.grupo = grupo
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
    // Un diseño recuperado que se quedó sin archivos: se completa con lo que se acaba de arrastrar
    for (const n of [...nuevos]) {
      const v = todos.findIndex((x) => !x.archivos.length && !x.storage_key && x.nombres.length > 0 && x.paquete === n.paquete && x.nombre === n.nombre && x.nombres.join("|") === n.nombres.join("|"))
      if (v < 0) continue
      todos[v] = { ...n, id: todos[v].id, orden: todos[v].orden, ficha: todos[v].ficha, origen: todos[v].origen, origen_detalle: todos[v].origen_detalle }
      nuevos[nuevos.indexOf(n)] = todos[v]
    }
    ref.current = [...todos, ...nuevos.filter((n) => !todos.includes(n))]
    setItems(ref.current)
    for (const n of nuevos) if (n.modo === "madera") void hacerFotos(n.id)
  }

  /** Fotos en madera, de una en una para no ahogar la computadora. */
  const hacerFotos = (id: string, otraVez = false): Promise<void> => {
    const turno = filaFotos.current.then(async () => {
      const it = ref.current.find((x) => x.id === id)
      if (!vivo.current || !it || it.modo !== "madera" || (it.fotos.length && !otraVez)) return
      const poner = (p: Partial<Item>) => cambiar(id, p)
      poner({ paso: "Haciendo fotos en madera…", error: "" })
      try {
        const r = await fotosDeDiseno(it.archivos, it.nombre, it.paquete, {
          tono: it.tono, giro: it.giro, avance: (p) => poner({ paso: `Haciendo fotos en madera… ${Math.round(p * 100)} %` }),
        })
        if (!r) throw new Error("De este formato no puedo hacer fotos. Agrega el DXF, PDF o STL con el mismo nombre, o una foto.")
        if (it.preview) URL.revokeObjectURL(it.preview)
        poner({ fotos: [r.portada, ...r.extras], datos: r.datos, giro: r.giro, preview: URL.createObjectURL(r.portada), imagen_url: "", extras_url: [], hoja360: null, url360: "", paso: "", error: r.aviso })
        // La vista 360 es un extra: si falla, el diseño sigue con sus fotos
        const listo = ref.current.find((x) => x.id === id)
        if (!vivo.current || !listo) return
        if (!r.pieza) return
        const hoja = await vuelta360(r.pieza, listo.nombre, listo.tono, {
          avance: (p) => poner({ paso: `Haciendo vista 360… ${Math.round(p * 100)} %` }),
        }).catch((e: Error) => {
          poner({ error: `No se pudo hacer la vista 360 (${e.message}). El diseño sigue con sus fotos.` })
          return null
        })
        poner({ hoja360: hoja, paso: "" })
      } catch (e) {
        // Con foto propia se sigue adelante; sin ella hay que avisar
        if (it.propia) poner({ modo: "original", preview: URL.createObjectURL(it.propia), paso: "", error: `Usé tu foto: ${(e as Error).message}` })
        else poner({ paso: "", estado: it.ficha ? "listo" : "error", error: (e as Error).message })
      }
    })
    filaFotos.current = turno
    turnos.current.set(id, turno)
    return turno
  }

  const mandar360 = async (f: File, sku = "") => {
    const fd = new FormData()
    fd.append("giro", f, "giro360.jpg")
    if (sku) fd.append("sku", sku)
    return (await api<{ url: string }>("/giro", undefined, fd)).url
  }

  /** El diseño ya está en la tienda: sólo se le agrega la vista 360. */
  const agregar360 = async (id: string) => {
    const it = ref.current.find((x) => x.id === id)
    if (!it?.hoja360 || !it.repetido_sku) return
    cambiar(id, { estado: "trabajando", paso: "Agregando la vista 360 al que ya está…" })
    try {
      await mandar360(it.hoja360, it.repetido_sku)
      quitar(id)
      setAviso("✓ Listo: el diseño que ya estaba en la tienda ahora tiene vista 360.")
    } catch (e) {
      cambiar(id, { estado: "repetido", paso: "", error: (e as Error).message })
    }
  }

  /** Lo saca de la tienda y lo deja en borradores. */
  const quitarDeVenta = async (id: string) => {
    const it = ref.current.find((x) => x.id === id)
    if (!it) return
    try {
      await api("/borradores", { sku: it.sku, accion: "ocultar" })
      cambiar(id, { estado: "borrador", error: "" })
      void cargarBorradores()
    } catch (e) {
      cambiar(id, { error: (e as Error).message })
    }
  }

  const mandarImagen = (f: File, modo: ModoFoto | "madera", contexto: string) => {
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
      await turnos.current.get(id) // que termine también la vista 360
      if (!ref.current.find((x) => x.id === id)?.fotos.length) await hacerFotos(id)
      it = ref.current.find((x) => x.id === id)!
    }
    const contexto = it.ficha?.titulo || it.nombre
    if (it.modo === "madera") {
      if (!it.fotos.length) throw new Error(it.error || "No se pudieron hacer las fotos.")
      cambiar(id, { paso: "Subiendo fotos…" })
      const hoja = it.hoja360
      const [url360, ...urls] = await Promise.all([
        hoja ? mandar360(hoja).catch(() => "") : "",
        ...it.fotos.map((f) => mandarImagen(f, "madera", contexto).then((r) => r.url)),
      ])
      if (hoja) cambiar(id, { url360, error: url360 ? "" : "No se pudo subir la vista 360. El diseño sigue con sus fotos." })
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
      it.paquete ? `Incluye: ${[...new Set(it.nombres.map(sinExt))].slice(0, 12).join(", ")}.` : "",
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

  /** ¿Ya está en la tienda, o dos veces en esta lista? Se revisa antes de gastar espacio e IA. */
  const buscarRepetido = async (id: string) => {
    const it = ref.current.find((x) => x.id === id)!
    cambiar(id, { paso: "Revisando si ya lo tienes…" })
    const { huellas, contiene, piezas } = it.huellas.length ? it : await huellasDeArchivos(it.archivos)
    cambiar(id, { huellas, contiene, piezas })
    if (it.permitido) return ""
    const otro = ref.current.find((x) => x.id !== id && (x.orden < it.orden || !!x.storage_key) && x.huellas.some((h) => huellas.includes(h)))
    if (otro) return `Es el mismo archivo que «${otro.ficha?.titulo || otro.nombre}», que está en esta lista.`
    const { repetidos } = await api<{ repetidos: { sku: string; titulo: string; estado: string }[] }>("/revisar", { huellas, sku: it.sku })
    cambiar(id, { repetido_sku: repetidos[0]?.sku || "" })
    return repetidos.length ? `Este archivo ya está en la tienda${repetidos[0].estado === "draft" ? " como borrador" : ""}: «${repetidos[0].titulo}».` : ""
  }

  const preparar = async (id: string) => {
    const it = ref.current.find((x) => x.id === id)
    if (!it) return
    if (!it.archivos.length && !it.storage_key) return cambiar(id, { estado: "error", error: it.nombres.length ? `Arrastra otra vez ${it.nombres.length === 1 ? `«${it.nombres[0]}»` : "los archivos"} para continuar.` : "Falta el archivo del diseño (DXF, STL, ZIP…). Arrástralo con el mismo nombre que la foto." })
    cambiar(id, { estado: "trabajando", error: "" })
    try {
      if (!it.storage_key) {
        const repetido = await buscarRepetido(id)
        if (repetido) return cambiar(id, { estado: "repetido", paso: "", error: repetido })
      }
      // Las fotos y el archivo se suben al mismo tiempo
      const subirArchivo = async () => {
        const { archivo, formatos } = await armarEntrega(ref.current.find((x) => x.id === id)!)
        cambiar(id, { paso: `Subiendo archivo (${Math.max(1, Math.round(archivo.size / 1048576))} MB)…` })
        const mb = Math.max(1, Math.round(archivo.size / 1048576))
        const r = await mandarArchivo(archivo, (p) => cambiar(id, { paso: `Subiendo archivo (${mb} MB)… ${Math.round(p * 100)} %` }))
        cambiar(id, { sku: r.sku, storage_key: r.storage_key, formato: formatos })
      }
      await Promise.all([it.imagen_url ? null : subirImagenes(id), it.storage_key ? null : subirArchivo()])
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
    // De dos en dos: mientras la IA escribe uno, el otro va subiendo
    const fila = ref.current.filter((x) => x.estado === "pendiente" || x.estado === "error").map((x) => x.id)
    const trabajar = async () => {
      for (let id = fila.shift(); id && vivo.current; id = fila.shift()) await preparar(id)
    }
    await Promise.all([trabajar(), trabajar()])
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

  const subirDeTodosModos = (id: string) => {
    cambiar(id, { permitido: true, estado: "pendiente", error: "" })
    void preparar(id)
  }

  const publicar = async (id: string, borrador = false) => {
    const it = ref.current.find((x) => x.id === id)
    if (!it?.ficha) return
    if (!it.imagen_url) return cambiar(id, { error: "Falta subir la foto: vuelve a elegirla." })
    if (!it.origen) return cambiar(id, { error: "Elige de dónde salió el diseño." })
    if (!borrador && !origenListo(it)) return cambiar(id, { error: it.origen === "nose" ? "Sin saber el origen sólo se puede guardar como borrador." : "Escribe de quién es el diseño y dónde está el permiso." })
    // Un paquete no puede vender lo que suelto quedó sin origen claro
    const dudosos = it.paquete && !borrador ? ref.current.filter((x) => x.id !== id && it.grupo && x.grupo === it.grupo && x.origen === "nose").length : 0
    if (dudosos) return cambiar(id, { error: `El paquete trae ${dudosos === 1 ? "1 diseño" : `${dudosos} diseños`} de los que no sabes el origen. Guárdalo en borrador, o arma la carpeta sin ellos.` })
    cambiar(id, { estado: "publicando", error: "" })
    try {
      const r = await api<{ url: string; creado: boolean; categoria: string | null }>("/publicar", {
        ...it.ficha,
        sku: it.sku,
        archivo_storage_key: it.storage_key,
        imagen_url: it.imagen_url,
        imagenes_extra: it.extras_url,
        giro_360: it.modo === "madera" ? it.url360 || undefined : undefined,
        gratis: it.gratis,
        origen: it.origen,
        origen_detalle: it.origen_detalle,
        comprobante_key: it.comprobante_key || undefined,
        derechos_confirmados: origenListo(it),
        huellas: it.huellas,
        contiene: it.contiene,
        piezas: it.piezas,
        permitir_repetido: it.permitido,
        borrador,
      })
      if (borrador) void cargarBorradores()
      cambiar(id, { estado: borrador ? "borrador" : "publicado", url: r.url, categoria: r.categoria || "", abierto: false })
    } catch (e) {
      cambiar(id, { estado: "listo", error: (e as Error).message })
    }
  }

  const publicarListos = async (borrador = false) => {
    setOcupado(true)
    for (const it of ref.current.filter((x) => x.estado === "listo" && (borrador ? !!x.origen : origenListo(x)))) if (vivo.current) await publicar(it.id, borrador)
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

  /** Los demás de la misma carpeta que todavía se pueden cambiar. */
  const hermanos = (it: Item) => (it.grupo ? items.filter((x) => x.id !== it.id && x.grupo === it.grupo && !terminado(x.estado) && x.estado !== "publicando") : [])
  /** Copia el origen a toda la carpeta (el comprobante no: es uno por diseño). */
  const origenATodos = (it: Item) => {
    const ids = new Set(hermanos(it).map((x) => x.id))
    ref.current = ref.current.map((x) => (ids.has(x.id) ? { ...x, origen: it.origen, origen_detalle: it.origen_detalle, error: "" } : x))
    setItems(ref.current)
  }
  /** Avisa si comprar los sueltos sale igual o más barato que el paquete. */
  const avisoPrecio = (it: Item) => {
    if (!it.paquete || !it.grupo || it.gratis || !it.ficha) return ""
    const sueltos = items.filter((x) => x.grupo === it.grupo && !x.paquete)
    if (sueltos.length < 2 || sueltos.some((x) => !x.ficha)) return ""
    const suma = sueltos.reduce((s, x) => s + (x.gratis ? 0 : x.ficha!.precio_mxn), 0)
    return it.ficha.precio_mxn >= suma ? `Los ${sueltos.length} diseños sueltos suman $${suma}: así el paquete no conviene. Baja su precio.` : `Comprados sueltos suman $${suma}: con el paquete el cliente ahorra $${suma - it.ficha.precio_mxn}.`
  }

  const cuenta = (e: Estado) => items.filter((x) => x.estado === e).length
  const listosParaVender = items.filter((x) => x.estado === "listo" && origenListo(x)).length
  const listosParaBorrador = items.filter((x) => x.estado === "listo" && x.origen).length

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
          <select style={{ ...campo, width: "auto", display: "inline-block" }} value={comoCarpeta} onChange={(e) => {
            setComoCarpeta(e.target.value as ComoCarpeta)
            try {
              localStorage.setItem("hetna_subir_carpeta", e.target.value)
            } catch { /* sin memoria del navegador: sólo no se recuerda */ }
          }}>
            <option value="sueltos">Cada diseño por separado</option>
            <option value="paquete">Un solo paquete</option>
            <option value="ambos">Sueltos y también en paquete</option>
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
      {sinGuardar && <div role="status" style={{ ...caja, background: "#FFFAEB", borderColor: "#F0D58A", color: "#5C3A00", fontSize: 13 }}>⚠ {sinGuardar}</div>}
      {recuperados > 0 && (
        <div role="status" style={{ ...caja, background: "#ECFDF3", borderColor: "#A6D8B5", color: "#14532D", fontSize: 13, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span>✓ Recuperé {recuperados === 1 ? "1 diseño que quedó pendiente" : `${recuperados} diseños que quedaron pendientes`}. Continúa donde te quedaste.</span>
          <button type="button" style={{ ...botonClaro, marginLeft: "auto" }} onClick={() => setRecuperados(0)}>Entendido</button>
        </div>
      )}

      {borradores.length > 0 && (
        <div style={caja}>
          <button type="button" aria-expanded={verBorradores} style={{ ...botonClaro, width: "100%", textAlign: "left" }} onClick={() => setVerBorradores((v) => !v)}>
            {verBorradores ? "▾" : "▸"} Borradores guardados ({borradores.length})
          </button>
          {verBorradores && borradores.map((b) => <FilaBorrador key={b.id} b={b} />)}
        </div>
      )}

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
            {items.length} en la lista · {cuenta("listo")} listos · {cuenta("publicado")} publicados{cuenta("borrador") ? ` · ${cuenta("borrador")} en borrador` : ""}{cuenta("repetido") ? ` · ${cuenta("repetido")} repetidos` : ""}{cuenta("error") ? ` · ${cuenta("error")} con error` : ""}
          </span>
          <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
            {items.some((x) => terminado(x.estado)) && (
              <button type="button" style={botonClaro} onClick={() => {
                ref.current = ref.current.filter((x) => !terminado(x.estado))
                setItems(ref.current)
              }}>Ocultar terminados</button>
            )}
            <button type="button" style={botonClaro} disabled={ocupado || !items.some((x) => x.estado === "pendiente" || x.estado === "error")} onClick={() => void prepararTodo()}>
              {ocupado ? "Trabajando…" : "1. Preparar todo con IA"}
            </button>
            <button type="button" style={{ ...botonClaro, opacity: ocupado || !listosParaBorrador ? 0.5 : 1 }} disabled={ocupado || !listosParaBorrador} onClick={() => void publicarListos(true)}>
              Guardar {listosParaBorrador || ""} en borrador
            </button>
            <button type="button" style={{ ...boton, opacity: ocupado || !listosParaVender ? 0.45 : 1 }} disabled={ocupado || !listosParaVender} onClick={() => void publicarListos()}>
              2. Publicar {listosParaVender || ""} listos
            </button>
          </span>
        </div>
      )}

      {items.map((it) => (
        <div key={it.id} style={{ ...caja, borderColor: terminado(it.estado) ? "#A6D8B5" : it.estado === "repetido" ? "#F0D58A" : it.estado === "error" ? "#F3B7B0" : C.borde }}>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div style={{ width: 132, flexShrink: 0 }}>
              {it.imagen_url || it.preview ? (
                <img src={it.imagen_url || it.preview} alt="" style={{ width: 132, height: 132, objectFit: "cover", borderRadius: 10, border: `1px solid ${C.borde}`, background: "#fff" }} />
              ) : (
                <div style={{ width: 132, height: 132, borderRadius: 10, background: C.suave, display: "grid", placeItems: "center", fontSize: 12, color: C.tenue }}>Sin foto</div>
              )}
              {it.modo === "madera" && it.hoja360 && <Ver360 hoja={it.hoja360} titulo={it.ficha?.titulo || it.nombre} />}
              {!terminado(it.estado) && (it.propia || it.fotos.length > 0) && (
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
                <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 700, color: terminado(it.estado) ? C.verde : it.estado === "repetido" ? C.ambar : it.estado === "error" ? C.rojo : C.tenue }}>
                  {it.estado === "pendiente" && (it.paso ? `⏳ ${it.paso}` : "Pendiente")}
                  {it.estado === "trabajando" && `⏳ ${it.paso}`}
                  {it.estado === "listo" && "Listo para revisar"}
                  {it.estado === "publicando" && "⏳ Publicando…"}
                  {it.estado === "publicado" && "✓ Publicado"}
                  {it.estado === "borrador" && "✓ Guardado en borrador"}
                  {it.estado === "repetido" && "Repetido"}
                  {it.estado === "error" && "Error"}
                </span>
              </div>
              <div style={{ fontSize: 12, color: C.tenue, marginTop: 2 }}>
                {it.paquete ? `📦 Paquete: ${it.nombres.length} archivos` : it.nombres.length ? it.nombres.join(" + ") : "⚠ Falta el archivo del diseño"}
                {it.storage_key ? " · archivo ya subido" : it.nombres.length > 0 && !it.archivos.length && " · ⚠ arrástralo otra vez"}
                {it.datos && ` · ${it.datos}`}
                {!it.propia && !it.fotos.length && !it.paso && !it.imagen_url && " · ⚠ Falta la foto"}
              </div>
              {it.fotos.length > 1 && it.modo === "madera" && !terminado(it.estado) && <p style={{ fontSize: 12, color: C.tenue, margin: "4px 0 0" }}>{it.fotos.length} fotos listas para la publicación</p>}
              {it.error && <p style={{ color: it.estado === "error" ? C.rojo : C.ambar, fontSize: 13, margin: "6px 0 0" }}>{it.error}</p>}
              {it.estado === "publicado" && (
                <p style={{ margin: "6px 0 0", fontSize: 13 }}>
                  Ya está a la venta: <a href={it.url} target="_blank" rel="noreferrer" style={{ color: C.naranja, fontWeight: 700 }}>{it.url}</a>
                  {it.categoria && ` · Categoría: ${it.categoria}`}
                </p>
              )}
              {terminado(it.estado) && (
                <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" style={botonClaro} onClick={() => quitar(it.id)}>Ocultar de esta lista</button>
                  {it.estado === "publicado" && <button type="button" style={{ ...botonClaro, color: C.rojo }} onClick={() => void quitarDeVenta(it.id)}>Quitar de la venta</button>}
                </div>
              )}
              {it.estado === "pendiente" && (
                <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                  <button type="button" style={botonClaro} onClick={() => void preparar(it.id)}>Preparar con IA</button>
                  <button type="button" style={{ ...botonClaro, color: C.rojo }} onClick={() => quitar(it.id)}>Quitar</button>
                </div>
              )}
              {it.estado === "borrador" && <p style={{ margin: "6px 0 0", fontSize: 13 }}>No está a la venta. Lo encuentras arriba, en «Borradores guardados».</p>}
              {it.estado === "repetido" && (
                <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                  <button type="button" style={{ ...botonClaro, color: C.rojo }} onClick={() => quitar(it.id)}>Quitar de la lista</button>
                  {it.repetido_sku && it.hoja360 && <button type="button" style={botonClaro} onClick={() => void agregar360(it.id)}>Ponerle vista 360 al que ya está</button>}
                  <button type="button" style={botonClaro} onClick={() => subirDeTodosModos(it.id)}>Subir de todos modos</button>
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

          {it.ficha && !terminado(it.estado) && it.estado !== "repetido" && (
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
                  {avisoPrecio(it) && <span style={{ fontSize: 12, color: avisoPrecio(it).includes("no conviene") ? C.ambar : C.verde }}>{avisoPrecio(it)}</span>}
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
              <div style={{ marginTop: 12 }}>
                <PreguntaOrigen origen={it.origen} detalle={it.origen_detalle} comprobante={!!it.comprobante_key} alCambiar={(p) => cambiar(it.id, { ...p, error: "" })}
                  alSubir={async (f) => cambiar(it.id, { comprobante_key: await mandarComprobante(f, it.sku) })} />
                {it.origen && hermanos(it).length > 0 && (
                  <button type="button" style={{ ...botonClaro, marginTop: 8 }} onClick={() => origenATodos(it)}>
                    Es lo mismo para los otros {hermanos(it).length} de esta carpeta
                  </button>
                )}
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
                <button type="button" style={{ ...botonClaro, color: C.rojo }} disabled={it.estado === "trabajando" || it.estado === "publicando"} onClick={() => quitar(it.id)}>Quitar</button>
                <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" style={botonClaro} disabled={it.estado !== "listo"} onClick={() => void rehacerFicha(it.id)}>Rehacer texto con IA</button>
                  <button type="button" style={{ ...botonClaro, opacity: it.estado !== "listo" || !it.origen ? 0.5 : 1 }} disabled={it.estado !== "listo" || !it.origen} onClick={() => void publicar(it.id, true)}>Guardar borrador</button>
                  <button type="button" style={{ ...boton, opacity: it.estado !== "listo" || !origenListo(it) ? 0.45 : 1 }} disabled={it.estado !== "listo" || !origenListo(it)} onClick={() => void publicar(it.id)}>Publicar</button>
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
