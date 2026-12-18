// Un proyecto de muebles listo para mandar a maquilar: las piezas acomodadas en
// hojas (un DXF por hoja, de la medida de la hoja) y un estimado de referencia
// del corte con su tablero.
//
// Antes se mandaba un solo DXF con todas las piezas en una tira (una cocina
// salía de 3 × 28 m) y la revisión del archivo lo marcaba como "enorme, puede
// que esté en otra unidad", y el estimado se calculaba sobre esa tira.
import { HOJAS_TABLERO, type Veta, acomodarEnTablero } from "./acomodoHojas"
import { type PiezaMueble, materialDe } from "./componentes"
import { type Trazo, dibujo } from "./geo2d"
import { piezasTendidas } from "./piezasTendidas"
import { dibujoDXF } from "./vectores"
import { type GrupoMueble, MATERIALES as MATERIALES_REF, type MaterialRef, estimarMueble } from "@/lib/cotizador/estimador"

export type ArchivoHoja = { nombre: string; contenido: string }
/** Una pieza de la lista de corte: su número es el que va dibujado en el DXF y en su etiqueta. */
export type FilaCorte = { n: number; nombre: string; material: string; largo: number; ancho: number; grosor: number; hoja: string }
export type HojasProyecto = {
  archivos: ArchivoHoja[]
  // por material: cuántas hojas y de qué
  grupos: { nombre: string; hojas: number; piezas: number; largo: number; ancho: number }[]
  hojas: number
  noCaben: string[] // van cada una en su propio DXF
  sinEstimar: string[] // materiales sin precio de referencia (madera maciza): no entran al estimado
  estimado: { min: number; max: number } | null
  lista: FilaCorte[] // en orden de número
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

/** Material de referencia del estimador más parecido ("Melamina nogal 16 mm" → Melamina 16 mm); null si no hay (madera maciza). */
export function materialReferencia(nombre: string, grosor: number): MaterialRef | null {
  const n = nombre.toLowerCase()
  if (!/melamina|triplay|contrachapad|mdf|hdf|fibracel|acr[ií]lico/.test(n) && /madera|encino|pino|cedro|parota|macizo/.test(n)) return null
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
  o: {
    proyecto: string
    largo?: number // la hoja (sin dato: la de cada material)
    ancho?: number
    separacion?: number
    margen?: number
    copias?: number
    conVeta?: boolean | ((material: string) => boolean) // respetar la veta (todo, o por material)
    vetaDe?: (nombrePieza: string) => Veta
    numeros?: boolean // número de cada pieza dibujado en el DXF (sin dato: sí)
  },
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
  const sinEstimar: string[] = []
  const base = slug(o.proyecto)
  const lista: FilaCorte[] = []
  let desde = 0 // los números siguen de un material al otro
  for (const [clave, g] of grupos.entries()) {
    const material = clave.split("|")[0]
    // la melamina se vende en hojas de 2440 × 1830; MDF, HDF y triplay, de 2440 × 1220
    const hojaRef = /melamina/i.test(g.nombre) ? HOJAS_TABLERO[1] : HOJAS_TABLERO[0]
    const largo = o.largo || hojaRef.largo
    const ancho = o.ancho || hojaRef.ancho
    const r = acomodarEnTablero(
      g.idx.map((i) => ({ id: `p${i}`, nombre: piezas[i].nombre, trazos: piezasTendidas([piezas[i]]), veta: o.vetaDe ? o.vetaDe(piezas[i].nombre) : ("largo" as const), cantidad: copias })),
      { largo, ancho, separacion: o.separacion ?? 8, margen: o.margen ?? 10, conVeta: typeof o.conVeta === "function" ? o.conVeta(material) : !!o.conVeta, etiquetas: o.numeros !== false, desde },
    )
    // el número de cada pieza: acomodarEnTablero los da en orden (pieza por pieza, copia por copia)
    const enHoja = new Map<number, string>()
    r.hojas.forEach((h, k) => h.colocadas.forEach((c) => enHoja.set(c.n, `Hoja ${k + 1} de ${r.hojas.length}`)))
    g.idx.forEach((i, t) => {
      const b = cajaPieza(piezas[i])
      for (let c = 0; c < copias; c++) {
        const n = desde + t * copias + c + 1
        lista.push({ n, nombre: piezas[i].nombre, material: g.nombre, largo: Math.round(Math.max(b.w, b.h)), ancho: Math.round(Math.min(b.w, b.h)), grosor: g.grosor, hoja: enHoja.get(n) || "Archivo aparte (no cabe en la hoja)" })
      }
    })
    desde += g.idx.length * copias
    // lo que no cabe en una hoja va en su propio archivo (no se pierde)
    for (const nom of new Set(r.noCaben)) {
      // acomodarEnTablero las nombra "Costado (2100 × 560 mm)"
      const i = g.idx.find((j) => piezas[j].nombre === nom.replace(/ \(\d+ × \d+ mm\)$/, ""))
      if (i === undefined) continue
      noCaben.push(nom)
      archivos.push({ nombre: `${base}-${slug(g.nombre)}-no-cabe-${slug(piezas[i].nombre)}.dxf`, contenido: dibujoDXF(dibujo(piezasTendidas([piezas[i]]))) })
    }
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
      const ref = materialReferencia(g.nombre, g.grosor)
      if (ref) paraEstimar.push({ material: ref, hojas: r.hojas.length, piezas: [...medidas.values()] })
      else sinEstimar.push(g.nombre)
    }
  }
  const e = paraEstimar.length ? estimarMueble(paraEstimar, { servicio: "router" }) : null
  return {
    archivos,
    grupos: resumen,
    hojas: resumen.reduce((t, g) => t + g.hojas, 0),
    noCaben,
    sinEstimar,
    estimado: e && e.max > 0 ? { min: e.min, max: e.max } : null,
    lista,
  }
}

// rectángulo que envuelve la pieza tendida (sus medidas de corte)
function cajaPieza(p: PiezaMueble) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const t of piezasTendidas([p])) for (const [x, y] of t.pts) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  return isFinite(x0) ? { w: x1 - x0, h: y1 - y0 } : { w: 0, h: 0 }
}

/** Para la nota del taller: lo que no cabe y lo que no entra al estimado. */
export const avisosHojas = (h: HojasProyecto) =>
  [
    h.noCaben.length ? `No caben en una hoja (van en su propio archivo): ${h.noCaben.slice(0, 6).join(", ")}.` : "",
    h.sinEstimar.length ? `Sin estimar (cotízalo aparte): ${h.sinEstimar.join(", ")}.` : "",
  ].filter(Boolean).join(" ")

/** "7 hojas de Melamina blanca 16 mm (2440 × 1830), 1 hoja de HDF 3 mm (2440 × 1220)" */
export const textoHojas = (h: HojasProyecto) =>
  h.grupos.map((g) => `${g.hojas} ${g.hojas === 1 ? "hoja" : "hojas"} de ${g.nombre} (${g.largo} × ${g.ancho})`).join(", ")
