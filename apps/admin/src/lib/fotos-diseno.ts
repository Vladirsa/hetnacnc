// Decide qué fotos hacerle a cada diseño de "Subir diseños":
//   STL                 -> 3 fotos en madera (portada, medidas, detalle)
//   DXF, SVG, PDF, AI   -> la pieza cortada en madera, con medidas, y su dibujo de líneas
//   ZIP / carpeta       -> un STL: sus 3 fotos. Varios: collage de hasta 4 piezas
//   DWG y demás         -> no se pueden dibujar aquí; usan el DXF/PDF del mismo nombre o tu foto
import { leerDXF, leerSVG, unir, type Dibujo, type P } from "../../../storefront/src/lib/generador/vectores"
import { vuelta360, fotosStl, leerStl, mm, ponerMedidas, type PiezaStl, type Tono } from "./fotos-stl"
import { leerZip } from "./zip-ligero"

export type FotosDiseno = { portada: File; extras: File[]; datos: string; aviso: string; giro?: PiezaStl["giro"] }
export type FuenteFoto = { nombre: string; tam: number; bytes: () => Promise<ArrayBuffer> }
export type OpcionesFoto = { tono: Tono; giro?: PiezaStl["giro"]; muestras?: number; avance?: (p: number) => void }

const ext = (n: string) => (n.split(".").pop() || "").toLowerCase()
const DIBUJOS = ["dxf", "svg", "pdf", "ai"]
/** ¿De este archivo se pueden sacar fotos aquí mismo? */
export const seDibuja = (n: string) => ["stl", "zip", ...DIBUJOS].includes(ext(n))
export const deArchivo = (f: File): FuenteFoto => ({ nombre: f.name, tam: f.size, bytes: () => f.arrayBuffer() })

async function leerDibujo(f: FuenteFoto): Promise<Dibujo> {
  const b = await f.bytes()
  const e = ext(f.nombre)
  let d: Dibujo
  if (e === "dxf") {
    if (new TextDecoder("latin1").decode(b.slice(0, 18)) === "AutoCAD Binary DXF") throw new Error("Es un DXF binario: guárdalo como DXF de texto (ASCII) o agrega una foto.")
    d = leerDXF(new TextDecoder().decode(b))
  } else if (e === "svg") d = leerSVG(new TextDecoder().decode(b))
  else d = await (await import("../../../storefront/src/lib/generador/leerPDF")).leerPDF(b)
  if (!d.trazos.length) throw new Error(`No encontré líneas en «${f.nombre}». ${d.avisos[0] || "Agrega una foto o captura."}`)
  return unir(d, 0.05)
}

function caja(d: Dibujo) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const t of d.trazos) for (const [x, y] of t.pts) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }
}

const FILAS = 1500
/** Contornos cerrados -> pieza con grosor. Un contorno dentro de otro es hueco. null si no hay área que cortar. */
export function darGrosor(d: Dibujo): Float32Array | null {
  const c = caja(d)
  const mayor = Math.max(c.w, c.h)
  const polis = d.trazos.filter((t) => t.cerrado && t.pts.length > 2).map((t) => t.pts)
  if (!polis.length || !(mayor > 0)) return null
  const g = mayor * 0.03
  const tris: number[] = []
  // Tapas: franjas delgadas con los cruces exactos de cada renglón (regla par-impar)
  const paso = c.h / FILAS
  const cruces: number[][] = Array.from({ length: FILAS }, () => [])
  for (const p of polis)
    for (let i = 0; i < p.length; i++) {
      const a: P = p[i], b: P = p[(i + 1) % p.length]
      if (a[1] === b[1]) continue
      const [lo, hi] = a[1] < b[1] ? [a, b] : [b, a]
      const f0 = Math.max(0, Math.ceil((lo[1] - c.y0) / paso - 0.5))
      const f1 = Math.min(FILAS - 1, Math.ceil((hi[1] - c.y0) / paso - 0.5) - 1)
      for (let f = f0; f <= f1; f++) cruces[f].push(lo[0] + ((c.y0 + (f + 0.5) * paso - lo[1]) * (hi[0] - lo[0])) / (hi[1] - lo[1]))
    }
  let area = 0
  cruces.forEach((xs, f) => {
    xs.sort((a, b) => a - b)
    const y = c.y0 + f * paso, z = y + paso
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const [a, b] = [xs[k], xs[k + 1]]
      if (b - a < 1e-6) continue
      area += (b - a) * paso
      tris.push(a, y, g, b, y, g, b, z, g, a, y, g, b, z, g, a, z, g, a, y, 0, b, z, 0, b, y, 0, a, y, 0, a, z, 0, b, z, 0)
    }
  })
  if (area < c.w * c.h * 0.004) return null
  for (const p of polis)
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]
      if (ax === bx && ay === by) continue
      tris.push(ax, ay, 0, bx, by, 0, bx, by, g, ax, ay, 0, bx, by, g, ax, ay, g)
    }
  return new Float32Array(tris)
}

const aJpg = (c: HTMLCanvasElement, nombre: string) =>
  new Promise<File>((ok, mal) => c.toBlob((b) => (b ? ok(new File([b], nombre, { type: "image/jpeg" })) : mal(new Error("No se pudo guardar la foto."))), "image/jpeg", 0.92))

function lienzoBlanco() {
  const c = document.createElement("canvas")
  c.width = c.height = 1200
  const x = c.getContext("2d")!
  x.fillStyle = "#fff"
  x.fillRect(0, 0, 1200, 1200)
  return { c, x }
}

/** El dibujo tal como lo abre el cliente: líneas sobre blanco, con sus medidas. */
function fotoLineas(d: Dibujo, nombre: string, conMedidas: boolean) {
  const { c, x } = lienzoBlanco()
  const b = caja(d)
  const k = 900 / Math.max(b.w, b.h, 1e-6)
  const X = (v: number) => 600 + (v - b.x0 - b.w / 2) * k
  const Y = (v: number) => 590 - (v - b.y0 - b.h / 2) * k
  x.strokeStyle = "#5A2E12"
  x.lineWidth = 2
  x.lineJoin = x.lineCap = "round"
  for (const t of d.trazos) {
    x.beginPath()
    t.pts.forEach(([px, py], i) => (i ? x.lineTo(X(px), Y(py)) : x.moveTo(X(px), Y(py))))
    if (t.cerrado) x.closePath()
    x.stroke()
  }
  if (conMedidas) ponerMedidas(x, { x0: X(b.x0), x1: X(b.x1), y0: Y(b.y1), y1: Y(b.y0) }, b.w, b.h, 0)
  return aJpg(c, `${nombre}-dibujo.jpg`)
}

async function de2D(f: FuenteFoto, o: OpcionesFoto): Promise<FotosDiseno> {
  const d = await leerDibujo(f)
  const base = f.nombre.replace(/^.*\//, "").replace(/\.[^.]+$/, "")
  const c = caja(d)
  const raro = Math.max(c.w, c.h) < 15 || Math.max(c.w, c.h) > 5000
  const lineas = await fotoLineas(d, base, !raro)
  const datos = raro ? "" : `Medidas del dibujo: ${mm(c.w)} × ${mm(c.h)}.`
  const aviso = raro ? `El dibujo mide ${mm(Math.max(c.w, c.h))}: revisa sus unidades. No puse medidas en la foto.` : ""
  const puntos = darGrosor(d)
  if (!puntos) return { portada: lineas, extras: [], datos, aviso: aviso || "No tiene contornos cerrados: la foto es el dibujo de líneas." }
  const r = await fotosStl({ puntos, giro: o.giro || [1, 0, 0, 0, 1, 0, 0, 0, 1] }, base, o.tono, { muestras: o.muestras, plano: true, soloPortada: raro, avance: o.avance })
  return { portada: r.portada, extras: raro ? [lineas] : [r.medidas, lineas], datos, aviso }
}

async function deStl(f: FuenteFoto, o: OpcionesFoto): Promise<FotosDiseno> {
  const p = leerStl(await f.bytes())
  const giro = o.giro || p.giro
  const r = await fotosStl({ puntos: p.puntos, giro }, f.nombre.replace(/^.*\//, ""), o.tono, { muestras: o.muestras, avance: o.avance })
  return { portada: r.portada, extras: [r.medidas, r.detalle], datos: r.aviso ? "" : `Medidas reales: ${r.tamano.map(mm).join(" × ")}.`, aviso: r.aviso, giro }
}

/** Collage de hasta 4 piezas para la portada de un paquete. */
async function dePaquete(fs: FuenteFoto[], nombre: string, o: OpcionesFoto): Promise<FotosDiseno> {
  // Piezas repartidas por toda la lista, no las 4 primeras (que suelen parecerse)
  const cuantas = Math.min(4, fs.length)
  const elegidas = Array.from({ length: cuantas }, (_, i) => fs[Math.floor((i * fs.length) / cuantas)])
  const lista = [...elegidas, ...fs.filter((f) => !elegidas.includes(f))].slice(0, 12) // si una falla, sigue otra
  const fotos: File[] = []
  let fallo = ""
  for (let i = 0; i < lista.length && fotos.length < cuantas; i++) {
    const f = lista[i]
    try {
      const avance = (p: number) => o.avance?.((fotos.length + p) / cuantas)
      if (ext(f.nombre) === "stl") {
        const p = leerStl(await f.bytes())
        fotos.push((await fotosStl(p, f.nombre.replace(/^.*\//, ""), o.tono, { muestras: o.muestras, soloPortada: true, avance })).portada)
      } else fotos.push((await de2D(f, { ...o, giro: undefined, avance })).portada)
    } catch (e) {
      fallo = (e as Error).message
    }
  }
  if (!fotos.length) throw new Error(fallo || "No pude dibujar ninguna pieza del paquete.")
  const datos = `Es un paquete con ${fs.length} diseños.`
  if (fotos.length === 1) return { portada: fotos[0], extras: [], datos, aviso: fallo }
  const { c, x } = lienzoBlanco()
  const lado = 590
  for (let i = 0; i < fotos.length; i++) {
    const im = await createImageBitmap(fotos[i])
    const fila = Math.floor(i / 2)
    const alto = fotos.length > 2 ? 5 + fila * 600 : 305
    const izq = i === fotos.length - 1 && fotos.length % 2 ? 305 : 5 + (i % 2) * 600
    x.drawImage(im, izq, alto, lado, lado)
  }
  return { portada: await aJpg(c, `${nombre}-paquete.jpg`), extras: fotos, datos, aviso: "" }
}

/** Vista 360 en madera. Sólo para un diseño que trae STL; null si no aplica. */
export async function giro360DeDiseno(archivos: File[], nombre: string, paquete: boolean, o: OpcionesFoto): Promise<File | null> {
  if (paquete) return null
  let stl: FuenteFoto | undefined = archivos.map(deArchivo).find((f) => ext(f.nombre) === "stl")
  if (!stl && archivos.length === 1 && ext(archivos[0].name) === "zip") {
    const dentro = disenosUnicos((await leerZip(archivos[0])).filter((e) => seDibuja(e.nombre)))
    if (dentro.length === 1 && ext(dentro[0].nombre) === "stl") stl = { ...dentro[0], bytes: async () => (await dentro[0].datos()).buffer }
  }
  if (!stl) return null
  const p = leerStl(await stl.bytes())
  return vuelta360({ puntos: p.puntos, giro: o.giro || p.giro }, nombre, o.tono, { muestras: o.muestras, avance: o.avance })
}

/**
 * Un archivo por diseño: silla.stl y silla.dxf son uno, también si vienen en carpetas
 * por formato (DXF/gato 1.dxf y SVG/gato 1.svg). Dos «1.stl» en carpetas distintas sí
 * son dos diseños: por eso de cada nombre se toma el formato que más se repite.
 */
export function disenosUnicos<T extends { nombre: string }>(archivos: T[]): T[] {
  const orden = ["stl", ...DIBUJOS]
  const porNombre = new Map<string, Map<string, T[]>>()
  for (const f of archivos) {
    const k = f.nombre.replace(/^.*\//, "").replace(/\.[^.]+$/, "").trim().toLowerCase()
    const e = ext(f.nombre)
    const formatos = porNombre.get(k) || new Map<string, T[]>()
    formatos.set(e, [...(formatos.get(e) || []), f])
    porNombre.set(k, formatos)
  }
  return [...porNombre.values()].flatMap((m) => [...m].sort((a, b) => b[1].length - a[1].length || orden.indexOf(a[0]) - orden.indexOf(b[0]))[0][1])
}

/** Fotos de un diseño a partir de sus archivos (uno o varios formatos). null si ninguno se puede dibujar. */
export async function fotosDeDiseno(archivos: File[], nombre: string, paquete: boolean, o: OpcionesFoto): Promise<FotosDiseno | null> {
  let fuentes = archivos.map(deArchivo)
  const zip = archivos.length === 1 && ext(archivos[0].name) === "zip" ? archivos[0] : null
  if (zip) {
    fuentes = (await leerZip(zip)).map((e) => ({ nombre: e.nombre, tam: e.tam, bytes: async () => (await e.datos()).buffer }))
    paquete = true
  }
  const utiles = fuentes.filter((f) => ext(f.nombre) !== "zip" && seDibuja(f.nombre))
  if (!utiles.length) return null
  if (paquete) {
    const unicos = disenosUnicos(utiles)
    if (unicos.length > 1) return dePaquete(unicos.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")), nombre, o)
  }
  const mejor = ["stl", ...DIBUJOS].map((e) => utiles.find((f) => ext(f.nombre) === e)).find(Boolean)!
  return ext(mejor.nombre) === "stl" ? deStl(mejor, o) : de2D(mejor, o)
}
