// Un proyecto de muebles listo para mandar a maquilar: las piezas acomodadas en
// hojas (un DXF por hoja, de la medida de la hoja) y un estimado de referencia
// del corte con su tablero.
//
// Antes se mandaba un solo DXF con todas las piezas en una tira (una cocina
// salía de 3 × 28 m) y la revisión del archivo lo marcaba como "enorme, puede
// que esté en otra unidad", y el estimado se calculaba sobre esa tira.
import { HOJAS_TABLERO, acomodarEnTablero } from "./acomodoHojas"
import { type PiezaMueble, materialDe } from "./componentes"
import { type Trazo, dibujo } from "./geo2d"
import { piezasTendidas } from "./piezasTendidas"
import { dibujoDXF } from "./vectores"
import { type GrupoMueble, MATERIALES as MATERIALES_REF, type MaterialRef, estimarMueble } from "@/lib/cotizador/estimador"

export type ArchivoHoja = { nombre: string; contenido: string }
export type HojasProyecto = {
  archivos: ArchivoHoja[]
  // por material: cuántas hojas y de qué
  grupos: { nombre: string; hojas: number; piezas: number; largo: number; ancho: number }[]
  hojas: number
  noCaben: string[]
  estimado: { min: number; max: number } | null
}

const SEP_HOJAS = 150 // separación entre hojas en el dibujo de acomodarEnTablero
const grosorTxt = (g: number) => String(Math.round(g * 10) / 10)
const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "hoja"

/** Material de referencia del estimador más parecido ("Melamina nogal 16 mm" → Melamina 16 mm). */
export function materialReferencia(nombre: string, grosor: number): MaterialRef {
  const n = nombre.toLowerCase()
  const clave = /triplay|contrachapad/.test(n) ? "triplay" : /mdf|hdf|fibracel/.test(n) ? "mdf" : /acr[ií]lico/.test(n) ? "acrilico" : "melamina"
  const lista = MATERIALES_REF.filter((m) => m.clave === clave)
  const base = lista.length ? lista : MATERIALES_REF.filter((m) => m.clave === "melamina")
  return base.reduce((a, b) => (Math.abs(b.espesor - grosor) < Math.abs(a.espesor - grosor) ? b : a))
}

/** Separa el dibujo de acomodarEnTablero (hojas una debajo de otra) en una lista de trazos por hoja, cada una desde (0, 0). */
export function separarHojas(trazos: Trazo[], nHojas: number, anchoHoja: number): Trazo[][] {
  const S = anchoHoja + SEP_HOJAS
  const out: Trazo[][] = Array.from({ length: nHojas }, () => [])
  for (const t of trazos) {
    if (t.capa === "hoja" || !t.pts.length) continue
    const ys = t.pts.map((p) => p[1])
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2
    const k = Math.min(nHojas - 1, Math.max(0, Math.round(-(cy - anchoHoja / 2) / S)))
    out[k].push({ ...t, pts: t.pts.map(([x, y]) => [x, y + k * S] as [number, number]) })
  }
  return out
}

export function hojasParaFabricar(
  piezas: PiezaMueble[],
  o: { proyecto: string; largo?: number; ancho?: number; separacion?: number; margen?: number; copias?: number },
): HojasProyecto {
  const copias = Math.max(1, Math.round(o.copias || 1))
  const grupos = new Map<string, { nombre: string; grosor: number; idx: number[] }>()
  piezas.forEach((p, i) => {
    const g = Math.round(p.grosor * 10) / 10
    const k = `${p.material}|${g}`
    if (!grupos.has(k)) grupos.set(k, { nombre: `${materialDe(p.material).nombre} ${grosorTxt(g)} mm`, grosor: g, idx: [] })
    grupos.get(k)!.idx.push(i)
  })
  const archivos: ArchivoHoja[] = []
  const resumen: HojasProyecto["grupos"] = []
  const paraEstimar: GrupoMueble[] = []
  const noCaben: string[] = []
  const base = slug(o.proyecto)
  for (const g of grupos.values()) {
    // la melamina se vende en hojas de 2440 × 1830; MDF, HDF y triplay, de 2440 × 1220
    const hojaRef = /melamina/i.test(g.nombre) ? HOJAS_TABLERO[1] : HOJAS_TABLERO[0]
    const largo = o.largo || hojaRef.largo
    const ancho = o.ancho || hojaRef.ancho
    const r = acomodarEnTablero(
      g.idx.map((i) => ({ id: `p${i}`, nombre: piezas[i].nombre, trazos: piezasTendidas([piezas[i]]), veta: "largo" as const, cantidad: copias })),
      { largo, ancho, separacion: o.separacion ?? 8, margen: o.margen ?? 10, conVeta: false, etiquetas: false },
    )
    noCaben.push(...r.noCaben)
    const porHoja = separarHojas(r.trazos, r.hojas.length, ancho)
    porHoja.forEach((tr, k) => {
      if (!tr.length) return
      archivos.push({ nombre: `${base}-${slug(g.nombre)}-hoja-${k + 1}-de-${porHoja.length}.dxf`, contenido: dibujoDXF(dibujo(tr)) })
    })
    resumen.push({ nombre: g.nombre, hojas: r.hojas.length, piezas: r.piezas, largo, ancho })
    if (r.hojas.length) {
      const medidas = new Map<string, { largo: number; ancho: number; cantidad: number }>()
      for (const h of r.hojas)
        for (const c of h.colocadas) {
          const L = Math.round(Math.max(c.w, c.h)), A = Math.round(Math.min(c.w, c.h))
          const kk = `${L}x${A}`
          const x = medidas.get(kk)
          if (x) x.cantidad++
          else medidas.set(kk, { largo: L, ancho: A, cantidad: 1 })
        }
      paraEstimar.push({ material: materialReferencia(g.nombre, g.grosor), hojas: r.hojas.length, piezas: [...medidas.values()] })
    }
  }
  const e = paraEstimar.length ? estimarMueble(paraEstimar, { servicio: "router" }) : null
  return {
    archivos,
    grupos: resumen,
    hojas: resumen.reduce((t, g) => t + g.hojas, 0),
    noCaben,
    estimado: e && e.max > 0 ? { min: e.min, max: e.max } : null,
  }
}

/** "7 hojas de Melamina blanca 16 mm (2440 × 1830), 1 hoja de HDF 3 mm (2440 × 1220)" */
export const textoHojas = (h: HojasProyecto) =>
  h.grupos.map((g) => `${g.hojas} ${g.hojas === 1 ? "hoja" : "hojas"} de ${g.nombre} (${g.largo} × ${g.ancho})`).join(", ")
