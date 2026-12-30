// Lo que se diseña en el Estudio de Muebles (el "documento"): su forma, el
// inicial, cómo se revisa lo guardado y los proyectos con nombre del navegador.
import { claveDiseno } from "@/lib/generador/piezasTendidas"
import { DISENOS_FRENTE, LADOS_CANTO, MATERIALES, TIRADORES, type DisenoFrente, type Tirador, esIdPropio, materialDe } from "@/lib/generador/componentes"
import { ANCHO_MIN_RELLENO, CUARTO_INICIO, ESCENA_INICIO, escenaInicio, esRelleno, idNuevo, maxAncho, modeloDe, type Abertura, type Cuarto, type ItemEscena, type MedidaReal, type Pared, type ParedReal, type AjustePieza } from "@/lib/generador/escenaMuebles"
import { esAccesorio, hexValido, leerOfertaItem } from "@/lib/generador/accesorios"
import type { Frente } from "@/lib/generador/gabinete"
import { type DefHerraje, leerHerraje } from "@/lib/generador/herrajes"
import { type ReglasTaller, reglasDeInicio, reglasValidas } from "@/lib/generador/reglasTaller"

export const FRENTES: { id: Frente; nombre: string }[] = [
  { id: "puertas", nombre: "2 puertas" },
  { id: "puerta", nombre: "1 puerta" },
  { id: "cajones", nombre: "Cajones" },
  { id: "cajon-puertas", nombre: "Cajón y puertas" },
  { id: "abatible", nombre: "Abatible" },
  { id: "nada", nombre: "Abierto" },
]

// grosores de la estructura que se pueden escoger (de 12 a 25 mm)
export const GROSORES_PROYECTO = [12, 15, 16, 18, 19, 25]
/** El grosor que sí tiene ese material, el más cercano al pedido. */
export const grosorPara = (material: string, pedido: number) => {
  // un tablero propio del taller («Mis materiales») trae un solo grosor: el nominal más cercano al que midieron
  const g = (MATERIALES.find((x) => x.id === material) ?? (esIdPropio(material) ? materialDe(material) : undefined))?.grosores.filter((n) => GROSORES_PROYECTO.includes(n)) || []
  return g.length ? g.reduce((a, b) => (Math.abs(b - pedido) < Math.abs(a - pedido) ? b : a)) : 16
}

// todo lo que se diseña (lo que se deshace, se guarda en el navegador y abre el paso 2)
// los tableros propios se aceptan por su id aunque todavía no lleguen de la cuenta: si ya no existen, el programa lo dice
const esMaterial = (v: unknown): v is string => typeof v === "string" && (MATERIALES.some((x) => x.id === v) || esIdPropio(v))
const matValido = (v: unknown) => (esMaterial(v) ? v : undefined)
/** Cambios a piezas de un mueble: material conocido, quitar u orillas con canto, con nombres cortos (máx. 80 piezas). */
function leerPiezas(v: unknown): Record<string, AjustePieza> | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined
  const r: Record<string, AjustePieza> = {}
  for (const [n, a] of Object.entries(v as Record<string, unknown>).slice(0, 80)) {
    if (!n || n.length > 80 || n === "__proto__" || !a || typeof a !== "object") continue
    const x = a as { material?: unknown; quitar?: unknown; canto?: unknown }
    const canto = Array.isArray(x.canto) ? LADOS_CANTO.filter((l) => (x.canto as unknown[]).includes(l)) : undefined
    const aj: AjustePieza = { ...(matValido(x.material) ? { material: matValido(x.material) } : {}), ...(x.quitar === true ? { quitar: true } : {}), ...(canto ? { canto } : {}) }
    if (aj.material || aj.quitar || aj.canto) r[n] = aj
  }
  return Object.keys(r).length ? r : undefined
}

// herraje: el de las uniones de todo el proyecto; herrajes: los del cliente que piden sus muebles (por id)
export type Doc = { items: ItemEscena[]; material: string; tirador: Tirador; disenoFrente: DisenoFrente; cubierta: boolean; alturaAltos: number; cuarto: Cuarto; herraje?: DefHerraje; herrajes?: DefHerraje[]; grosor?: number /* de la estructura; sin dato: el más cercano a 16 que tenga el material */; reglas?: ReglasTaller /* las del taller con las que se arma; sin dato: las de fábrica */; materialFrentes?: string /* puertas y frentes de cajón; sin dato: el mismo del cuerpo */ }
export const DOC_INICIO = (): Doc => ({ items: escenaInicio(), material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso", cubierta: true, alturaAltos: ESCENA_INICIO.alturaAltos, cuarto: CUARTO_INICIO })
export const GUARDADO = "hetna-programa-doc"
const num = (v: unknown, min: number, max: number, def: number) => (typeof v === "number" && isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : def)
// ids como los de idNuevo; uno raro (vacío, "constructor", "__proto__"…) o repetido se cambia por uno nuevo
const ID_OK = /^[a-z][a-z0-9]{1,39}$/
function idValido(id: unknown, vistos: Set<string>) {
  const v = typeof id === "string" && ID_OK.test(id) && !(id in Object.prototype) && !vistos.has(id) ? id : idNuevo()
  vistos.add(v)
  return v
}
// medidas reales del cuarto: sólo los números que tengan sentido
function leerReales(g: unknown): Pick<Cuarto, "reales"> | Record<string, never> {
  if (!g || typeof g !== "object") return {}
  const out: Partial<Record<ParedReal, MedidaReal>> = {}
  for (const p of ["A", "izq", "der"] as ParedReal[]) {
    const m = (g as Record<string, unknown>)[p]
    if (!m || typeof m !== "object") continue
    const r = m as Record<string, unknown>
    const pos = (k: string, min: number, max: number) => (typeof r[k] === "number" && isFinite(r[k] as number) && (r[k] as number) > 0 ? { [k]: num(r[k], min, max, min) } : {})
    const con = (k: string, lim: number) => (typeof r[k] === "number" && isFinite(r[k] as number) && r[k] !== 0 ? { [k]: num(r[k], -lim, lim, 0) } : {})
    const mr: MedidaReal = { ...pos("abajo", 300, 12000), ...pos("medio", 300, 12000), ...pos("arriba", 300, 12000), ...con("desplome", 100), ...con("desnivel", 100), ...pos("techo", 2000, 4000) }
    if (Object.keys(mr).length) out[p] = mr
  }
  return Object.keys(out).length ? { reales: out } : {}
}

// lo guardado en el navegador se revisa antes de usarlo (puede venir de otra versión o dañado)
export function leerDoc(g: unknown): Doc | null {
  if (!g || typeof g !== "object") return null
  const d = g as Partial<Doc>
  if (!Array.isArray(d.items)) return null
  const paredes: Pared[] = ["A", "izq", "der", "isla"]
  const vistos = new Set<string>()
  const items = d.items
    .filter((it): it is ItemEscena => !!it && typeof it === "object" && typeof it.modelo === "string" && !!modeloDe(it.modelo))
    .slice(0, 80)
    .map((it) => {
      const md = modeloDe(it.modelo)!.medidas
      return {
        id: idValido(it.id, vistos),
        modelo: it.modelo,
        frente: FRENTES.some((f) => f.id === it.frente) || it.frente === "esquinero" ? it.frente : undefined,
        repisas: typeof it.repisas === "number" ? num(it.repisas, 0, 8, 0) : undefined,
        cajones: typeof it.cajones === "number" ? num(it.cajones, 1, 8, 3) : undefined,
        cajonesInt: typeof it.cajonesInt === "number" ? num(it.cajonesInt, 0, 4, 0) : undefined,
        repisasEn: Array.isArray(it.repisasEn) ? it.repisasEn.filter((z): z is number => typeof z === "number" && Number.isFinite(z)).slice(0, 8).map((z) => Math.round(num(z, 0, 2600, 0))).sort((a, b) => a - b) : undefined,
        ...(typeof it.peine === "number" && Number.isFinite(it.peine) ? { peine: Math.max(0, Math.min(1, it.peine)) } : {}),
        divisionesX: Array.isArray(it.divisionesX) ? it.divisionesX.filter((z): z is number => typeof z === "number" && Number.isFinite(z)).slice(0, 5).map((z) => Math.round(num(z, 0, 3000, 0))).sort((a, b) => a - b) : undefined,
        movibles: typeof it.movibles === "boolean" ? it.movibles : undefined,
        recorteFrente: it.recorteFrente === true ? true : undefined,
        recorteAtras: it.recorteAtras === true ? true : undefined,
        ancho: num(it.ancho, esRelleno(it.modelo) ? ANCHO_MIN_RELLENO : 150, maxAncho(it.modelo), md.ancho),
        alto: num(it.alto, 200, 2600, md.alto),
        fondo: num(it.fondo, 150, 900, md.fondo),
        pared: it.pared && paredes.includes(it.pared) ? it.pared : undefined,
        separacion: it.separacion ? num(it.separacion, 0, 3000, 0) : undefined,
        material: matValido(it.material),
        piezas: leerPiezas(it.piezas),
        herraje: typeof it.herraje === "string" && /^[\w-]{1,40}$/.test(it.herraje) ? it.herraje : undefined,
        color: esAccesorio(it.modelo) ? hexValido(it.color) : undefined,
        oferta: esAccesorio(it.modelo) ? leerOfertaItem(it.oferta) : undefined,
      }
    })
  const c = (d.cuarto || {}) as Partial<Cuarto>
  const cuarto: Cuarto = {
    forma: c.forma === "L" || c.forma === "U" ? c.forma : "recta",
    ladoL: c.ladoL === "der" ? "der" : "izq",
    isla: !!c.isla,
    ancho: num(c.ancho, 1200, 12000, CUARTO_INICIO.ancho),
    izq: num(c.izq, 600, 12000, CUARTO_INICIO.izq),
    der: num(c.der, 600, 12000, CUARTO_INICIO.der),
    alto: num(c.alto, 2100, 4000, CUARTO_INICIO.alto),
    pasilloIsla: num(c.pasilloIsla, 700, 3000, CUARTO_INICIO.pasilloIsla),
    aberturas: (Array.isArray(c.aberturas) ? c.aberturas : [])
      .filter((a): a is Abertura => !!a && typeof a === "object" && ["A", "izq", "der"].includes(a.pared) && (a.tipo === "ventana" || a.tipo === "puerta"))
      .slice(0, 12)
      .map((a) => ({ id: idValido(a.id, vistos), pared: a.pared, tipo: a.tipo, desde: num(a.desde, 0, 12000, 0), ancho: num(a.ancho, 200, 6000, 900), alto: num(a.alto, 200, 3000, 1000), sobrePiso: num(a.sobrePiso, 0, 3000, 1000) })),
    ...leerReales(c.reales),
    ...(c.zoclo && typeof c.zoclo === "object" && num(c.zoclo.alto, 0, 300, 0) > 0
      ? { zoclo: { alto: num(c.zoclo.alto, 0, 300, 0), grueso: num(c.zoclo.grueso, 1, 60, 15), solucion: c.zoclo.solucion === "muesca" ? "muesca" : "separar" } }
      : {}),
  }
  return {
    items,
    material: esMaterial(d.material) ? d.material : "melamina-blanca",
    tirador: TIRADORES.some((x) => x.id === d.tirador) ? (d.tirador as Tirador) : "jaladera",
    disenoFrente: DISENOS_FRENTE.some((x) => x.id === d.disenoFrente) ? (d.disenoFrente as DisenoFrente) : "liso",
    cubierta: d.cubierta !== false,
    alturaAltos: num(d.alturaAltos, 900, 2200, ESCENA_INICIO.alturaAltos),
    cuarto,
    ...(leerHerraje(d.herraje) ? { herraje: leerHerraje(d.herraje)! } : {}),
    ...(Array.isArray(d.herrajes) ? { herrajes: d.herrajes.map(leerHerraje).filter((h): h is DefHerraje => !!h).slice(0, 12) } : {}),
    // al final, como lo deja cambiarDoc (la firma de «sin guardar» compara el texto)
    ...(typeof d.grosor === "number" && GROSORES_PROYECTO.includes(d.grosor) ? { grosor: d.grosor } : {}),
    ...(d.reglas && typeof d.reglas === "object" && !reglasDeInicio(d.reglas) ? { reglas: reglasValidas(d.reglas) } : {}),
    ...(matValido(d.materialFrentes) && d.materialFrentes !== d.material ? { materialFrentes: d.materialFrentes } : {}),
  }
}

// ---- proyectos con nombre (en este navegador) y archivo para llevarlos a otro equipo ----
export type Proyecto = { id: string; nombre: string; fecha: number; doc: Doc; /** su copia en la cuenta */ nube?: Nube; ficha?: Ficha }
/** De qué cuenta es, qué versión se subió o se bajó y cómo estaba entonces (para saber si hay algo sin subir). */
export type Nube = { id: string; cuenta: string; version: string; huella: string }
/** Lo que se ve en la lista sin abrir el proyecto. `h` es el diseño de ese momento; `cot` y `arch`, el que se cotizó y el de los archivos. */
export type Ficha = { muebles: number; costo: number; faltan?: boolean; h?: string; cot?: string; arch?: string; foto?: string }

const texto = (x: unknown, max: number) => (typeof x === "string" && x && x.length <= max ? x : undefined)
export function fichaValida(x: unknown): Ficha | undefined {
  if (!x || typeof x !== "object") return undefined
  const f = x as Record<string, unknown>
  const n = (v: unknown) => (typeof v === "number" && isFinite(v) && v >= 0 ? v : 0)
  const h = texto(f.h, 60), cot = texto(f.cot, 60), arch = texto(f.arch, 60), foto = texto(f.foto, 60_000)
  return { muebles: Math.round(n(f.muebles)), costo: n(f.costo), ...(f.faltan === true ? { faltan: true } : {}), ...(h ? { h } : {}), ...(cot ? { cot } : {}), ...(arch ? { arch } : {}), ...(foto && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(foto) ? { foto } : {}) }
}
function nubeValida(x: unknown): Nube | undefined {
  const n = (x && typeof x === "object" ? x : {}) as Record<string, unknown>
  const id = texto(n.id, 40), cuenta = texto(n.cuenta, 40), version = texto(n.version, 40), huella = texto(n.huella, 40)
  return id && cuenta && version && huella ? { id, cuenta, version, huella } : undefined
}
const PROYECTOS = "hetna-programa-proyectos"
export const MAX_PROYECTOS = 30
const FORMATO = "hetna-estudio-muebles"

export const NOMBRE_INICIO = "Mi cocina"
export const NOMBRE_NUEVO = "Proyecto nuevo"
export const limpiarNombre = (n: unknown) => (typeof n === "string" ? n.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60) : "") || "Mi proyecto"

// el diseño sin sus ids (cambian al leerlo): sirve para saber si hay cambios sin guardar
export const firma = ({ grosor, reglas, materialFrentes, ...d }: Doc) =>
  // los opcionales, siempre al final y en el mismo orden: si no, un proyecto igual parecería «sin guardar»
  JSON.stringify({ ...d, items: d.items.map(({ id: _i, ...r }) => r), cuarto: { ...d.cuarto, aberturas: d.cuarto.aberturas.map(({ id: _a, ...r }) => r) }, grosor, reglas, materialFrentes })

/** Seña corta del diseño y su nombre, tal como queda al guardarlo y volverlo a leer. */
export const huella = (nombre: string, doc: Doc) => claveDiseno(limpiarNombre(nombre) + firma(leerDoc(JSON.parse(JSON.stringify(doc))) || doc))

export function leerProyectos(): Proyecto[] {
  try {
    const g = JSON.parse(localStorage.getItem(PROYECTOS) || "[]")
    if (!Array.isArray(g)) return []
    const vistos = new Set<string>()
    return g
      .map((p): Proyecto | null => {
        if (!p || typeof p !== "object") return null
        const doc = leerDoc(p.doc)
        const id = typeof p.id === "string" && p.id.length <= 40 ? p.id : ""
        if (!doc || !id || vistos.has(id)) return null
        vistos.add(id)
        const nube = nubeValida(p.nube), ficha = fichaValida(p.ficha)
        return { id, nombre: limpiarNombre(p.nombre), fecha: typeof p.fecha === "number" && isFinite(p.fecha) ? p.fecha : 0, doc, ...(nube ? { nube } : {}), ...(ficha ? { ficha } : {}) }
      })
      .filter((p): p is Proyecto => !!p)
      .sort((a, b) => b.fecha - a.fecha)
      .slice(0, MAX_PROYECTOS)
  } catch {
    return []
  }
}

// devuelve false si el navegador no tiene espacio
export function escribirProyectos(lista: Proyecto[]): boolean {
  const l = lista.slice(0, MAX_PROYECTOS)
  // si no cabe, primero se sueltan las fotos: los diseños son lo que importa
  for (const x of [l, l.map(({ ficha, ...p }) => (ficha ? { ...p, ficha: { ...ficha, foto: undefined } } : p))]) {
    try {
      localStorage.setItem(PROYECTOS, JSON.stringify(x))
      return true
    } catch {
      // sin espacio
    }
  }
  return false
}

export const idProyecto = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

// el archivo .json que se descarga: se marca para reconocerlo al subirlo
export const aArchivo = (nombre: string, doc: Doc) => JSON.stringify({ formato: FORMATO, version: 1, nombre: limpiarNombre(nombre), doc }, null, 1)

export function deArchivo(txt: string): { nombre: string; doc: Doc } | null {
  try {
    const g = JSON.parse(txt)
    if (!g || typeof g !== "object" || g.formato !== FORMATO) return null
    const doc = leerDoc(g.doc)
    return doc ? { nombre: limpiarNombre(g.nombre), doc } : null
  } catch {
    return null
  }
}

// nombre que no choque con otro proyecto: "Cocina", "Cocina (2)", "Cocina (3)"…
function nombreLibre(lista: Proyecto[], nombre: string, salvo: string | null) {
  const usado = (n: string) => lista.some((p) => p.id !== salvo && p.nombre.toLowerCase() === n.toLowerCase())
  const base = limpiarNombre(nombre)
  if (!usado(base)) return base
  for (let k = 2; ; k++) {
    const n = `${base.slice(0, 54)} (${k})`
    if (!usado(n)) return n
  }
}

/** Guarda el diseño: actualiza el proyecto abierto (id) o crea uno nuevo. Lee la lista al momento
 *  (otra pestaña pudo cambiarla) y nunca pisa otro proyecto por tener el mismo nombre. */
export function guardarProyecto(id: string | null, nombre: string, doc: Doc, ficha?: Ficha): { ok: true; proyecto: Proyecto } | { ok: false; error: string } {
  let lista = leerProyectos()
  const previo = id ? lista.find((p) => p.id === id) : undefined
  if (!previo && lista.length >= MAX_PROYECTOS) {
    // el más viejo que ya está completo en la cuenta deja su lugar aquí: se vuelve a bajar al abrirlo
    const sale = [...lista].reverse().find((p) => p.nube && p.nube.huella === huella(p.nombre, p.doc))
    if (sale) lista = lista.filter((p) => p !== sale)
  }
  if (!previo && lista.length >= MAX_PROYECTOS) return { ok: false, error: `Ya tienes ${MAX_PROYECTOS} proyectos. Borra uno para guardar otro.` }
  const proyecto: Proyecto = { id: previo?.id || idProyecto(), nombre: nombreLibre(lista, nombre, previo?.id || null), fecha: Date.now(), doc, ...(previo?.nube ? { nube: previo.nube } : {}), ...(ficha || previo?.ficha ? { ficha: { ...previo?.ficha, ...ficha } as Ficha } : {}) }
  if (!escribirProyectos([proyecto, ...lista.filter((p) => p.id !== proyecto.id)])) return { ok: false, error: "El navegador no tiene espacio. Borra un proyecto o descarga el archivo." }
  return { ok: true, proyecto }
}
