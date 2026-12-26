// Un proyecto de muebles acomodado en hojas, cada tablero en su hoja de compra: la cuenta de hojas
// que usan el costo, el PDF y las etiquetas (cuentaDeHojas) y, para mandar a maquilar, un DXF por
// hoja (de la medida de la hoja) con un estimado de referencia del corte con su tablero.
//
// Antes se mandaba un solo DXF con todas las piezas en una tira (una cocina
// salía de 3 × 28 m) y la revisión del archivo lo marcaba como "enorme, puede
// que esté en otra unidad", y el estimado se calculaba sobre esa tira.
import { type Acomodo, HOJAS_TABLERO, type Veta } from "./acomodoHojas"
import { type PiezaMueble, ladosPieza, materialDe, textoCantoPieza } from "./componentes"
import { piezaSinCanto } from "./descuentoCanto"
import { type Trazo, dibujo } from "./geo2d"
import { piezasTendidas } from "./piezasTendidas"
import { dibujoDXF } from "./vectores"
import { type GrupoMueble, MATERIALES as MATERIALES_REF, type MaterialRef, estimarMueble } from "@/lib/cotizador/estimador"
import { acomodarConVeta, bloquesDeVeta } from "@/lib/muebles/vetaContinua"

export type ArchivoHoja = { nombre: string; contenido: string }
/** Una pieza de la lista de corte: su número es el que va dibujado en el DXF y en su etiqueta. */
export type FilaCorte = { n: number; nombre: string; material: string; largo: number; ancho: number; grosor: number; hoja: string; canto: string /* "1L (frente)": orillas largas y cortas con canto y dónde; "" sin canto */; /** medida a la que va en el archivo, si se le descontó el canto (largo y ancho son siempre la medida final) */ corte?: { largo: number; ancho: number } }
export type HojasProyecto = {
  archivos: ArchivoHoja[]
  // por material: cuántas hojas y de qué
  grupos: { nombre: string; hojas: number; piezas: number; largo: number; ancho: number }[]
  hojas: number
  noCaben: string[] // van cada una en su propio DXF
  sinEstimar: string[] // materiales sin precio de referencia (madera maciza): no entran al estimado
  estimado: { min: number; max: number } | null
  lista: FilaCorte[] // en orden de número
  canto: number // mm descontados en cada orilla con canto (0: archivos a medida final)
  vetaContinua: number // grupos de frentes que se cortan juntos para que la veta siga de uno a otro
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

/** Una medida de hoja; `id` si es de la lista (HOJAS_TABLERO). */
export type MedidaHoja = { id?: string; largo: number; ancho: number }
/** La hoja de compra de cada tablero: recibe el material y el grosor de la pieza (hojasDeCompra, en presupuestoMueble.ts). */
export type HojaDeTablero = (material: string, grosor: number) => MedidaHoja | undefined
export type OpcionesAcomodo = {
  /** una misma hoja para todos los tableros (manda sobre `hojaDe`) */
  largo?: number
  ancho?: number
  /** la hoja de cada tablero; sin dato, la de 1.22 × 2.44 */
  hojaDe?: HojaDeTablero
  separacion?: number
  margen?: number
  copias?: number
  conVeta?: boolean | ((material: string) => boolean) // respetar la veta (todo, o por material)
  vetaDe?: (nombrePieza: string) => Veta
  canto?: number // mm que se descuentan en cada orilla con canto (sin dato: no se descuenta)
  numeros?: boolean // número de cada pieza dibujado en el DXF, capa ETIQUETA (sin dato: no)
}
/** Un tablero (material y grosor) con sus piezas acomodadas en su hoja. */
export type TableroAcomodado = {
  /** «material|grosor»: la misma clave del costo (grupoHoja) */
  clave: string
  material: string
  grosor: number
  /** "Melamina blanca 16 mm" */
  nombre: string
  /** índices en la lista de piezas */
  idx: number[]
  hoja: MedidaHoja
  r: Acomodo
  /** grupos de frentes que quedaron juntos (veta continua) */
  juntas: number
}

const HOJA_122: MedidaHoja = { id: HOJAS_TABLERO[0].id, largo: HOJAS_TABLERO[0].largo, ancho: HOJAS_TABLERO[0].ancho }

/**
 * El acomodo real del proyecto: cada tablero (material y grosor) en su hoja de compra. Es LA cuenta
 * de hojas de Muebles: de aquí salen el costo de Cuarto completo, su PDF, las etiquetas y los
 * archivos de Mandar a maquilar, para que en todos lados diga lo mismo.
 */
export function acomodoPorTablero(finales: PiezaMueble[], o: OpcionesAcomodo): { /** las piezas a su medida de corte */ piezas: PiezaMueble[]; canto: number; copias: number; tableros: TableroAcomodado[] } {
  const copias = Math.max(1, Math.round(o.copias || 1))
  // a los archivos van a su medida de corte; en la lista, la final
  const canto = o.canto && o.canto > 0 ? o.canto : 0
  const piezas = finales.map((p) => piezaSinCanto(p, canto))
  const grupos = new Map<string, { nombre: string; material: string; grosor: number; idx: number[] }>()
  piezas.forEach((p, i) => {
    const g = Math.round(p.grosor * 10) / 10
    const k = `${p.material}|${g}`
    if (!grupos.has(k)) grupos.set(k, { nombre: `${materialDe(p.material).nombre} ${grosorTxt(g)} mm`, material: p.material, grosor: g, idx: [] })
    grupos.get(k)!.idx.push(i)
  })
  const fija: MedidaHoja | null = o.largo && o.ancho ? { id: HOJAS_TABLERO.find((h) => h.largo === o.largo && h.ancho === o.ancho)?.id, largo: o.largo, ancho: o.ancho } : null
  const separacion = o.separacion ?? 8, margen = o.margen ?? 10
  const tableros: TableroAcomodado[] = []
  let desde = 0 // los números siguen de un material al otro
  for (const [clave, g] of grupos.entries()) {
    const hoja = fija ?? o.hojaDe?.(g.material, g.grosor) ?? HOJA_122
    const { largo, ancho } = hoja
    const conVeta = typeof o.conVeta === "function" ? o.conVeta(g.material) : !!o.conVeta
    // los índices del bloque son los de esta lista: los de otro material no estorban
    const bloques = conVeta && copias === 1 ? bloquesDeVeta({ piezas }, separacion, o.vetaDe, { largo: largo - 2 * margen, ancho: ancho - 2 * margen }) : []
    const { r, juntas } = acomodarConVeta(
      g.idx.map((i) => ({ id: `p${i}`, nombre: piezas[i].nombre, trazos: piezasTendidas([piezas[i]], { caraArriba: true }), veta: o.vetaDe ? o.vetaDe(piezas[i].nombre) : ("largo" as const), cantidad: copias })),
      bloques,
      { largo, ancho, separacion, margen, conVeta, etiquetas: !!o.numeros, desde },
    )
    for (const x of r.numeradas) desde = Math.max(desde, x.n)
    tableros.push({ clave, material: g.material, grosor: g.grosor, nombre: g.nombre, idx: g.idx, hoja, r, juntas })
  }
  return { piezas, canto, copias, tableros }
}

/** Las hojas de cada tablero, sin archivos: lo que necesita el costo. */
export type CuentaHojas = {
  tableros: { clave: string; material: string; grosor: number; nombre: string; hoja: MedidaHoja; hojas: number; piezas: number; aprovechamiento: number; noCaben: string[] }[]
  hojas: number
  /** piezas más grandes que la hoja de su tablero: no están en ninguna hoja */
  noCaben: string[]
}
/** La misma cuenta de `hojasParaFabricar` (mismo acomodo), sin dibujar los archivos. */
export function cuentaDeHojas(finales: PiezaMueble[], o: OpcionesAcomodo): CuentaHojas {
  const tableros = acomodoPorTablero(finales, { ...o, numeros: false }).tableros.map((t) => ({ clave: t.clave, material: t.material, grosor: t.grosor, nombre: t.nombre, hoja: t.hoja, hojas: t.r.hojas.length, piezas: t.r.piezas, aprovechamiento: t.r.aprovechamiento, noCaben: [...new Set(t.r.noCaben)] }))
  return { tableros, hojas: tableros.reduce((n, t) => n + t.hojas, 0), noCaben: tableros.flatMap((t) => t.noCaben) }
}

export function hojasParaFabricar(finales: PiezaMueble[], o: OpcionesAcomodo & { proyecto: string }): HojasProyecto {
  const { piezas, canto, tableros } = acomodoPorTablero(finales, o)
  let vetaContinua = 0
  const archivos: ArchivoHoja[] = []
  const resumen: HojasProyecto["grupos"] = []
  const paraEstimar: GrupoMueble[] = []
  const noCaben: string[] = []
  const sinEstimar: string[] = []
  const base = slug(o.proyecto)
  const lista: FilaCorte[] = []
  for (const g of tableros) {
    const { r } = g
    const { largo, ancho } = g.hoja
    vetaContinua += g.juntas
    // la lista de corte con los mismos números que acomodarEnTablero dibujó
    for (const x of r.numeradas) {
      const p = finales[Number(x.id.slice(1))]
      const redondo = (a: number, b: number) => ({ largo: Math.round(Math.max(a, b)), ancho: Math.round(Math.min(a, b)) })
      const corte = redondo(x.w, x.h), f = ladosPieza(p), final = canto ? redondo(f.a, f.b) : corte
      const cambia = corte.largo !== final.largo || corte.ancho !== final.ancho
      lista.push({ n: x.n, canto: textoCantoPieza(p), nombre: p.nombre, material: g.nombre, ...final, ...(cambia ? { corte } : {}), grosor: g.grosor, hoja: x.hoja === null ? "Aparte: no cabe" : `Hoja ${x.hoja + 1} de ${r.hojas.length}` })
    }
    // lo que no cabe en una hoja va en su propio archivo (no se pierde)
    for (const nom of new Set(r.noCaben)) {
      // acomodarEnTablero las nombra "Costado (2100 × 560 mm)"
      const i = g.idx.find((j) => piezas[j].nombre === nom.replace(/ \(\d+ × \d+ mm\)$/, ""))
      if (i === undefined) continue
      noCaben.push(nom)
      archivos.push({ nombre: `${base}-${slug(g.nombre)}-no-cabe-${slug(piezas[i].nombre)}.dxf`, contenido: dibujoDXF(dibujo(piezasTendidas([piezas[i]], { caraArriba: true }))) })
    }
    const porHoja = separarHojas(r.trazos, r.hojas.length, ancho)
    porHoja.forEach((tr, k) => {
      if (!tr.length) return
      // desde la esquina de la hoja: si se midiera desde la primera pieza, se perdería el margen y el taller cortaría fuera del tablero
      archivos.push({ nombre: `${base}-${slug(g.nombre)}-hoja-${k + 1}-de-${porHoja.length}.dxf`, contenido: dibujoDXF(dibujo(tr), undefined, [0, 0], [0, 0]) })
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
      // el precio de referencia de Muebles es por hoja de 1.22 × 2.44 (referencias-dueno.ts): una hoja
      // más grande cuenta por lo que mide, para que el estimado no baje sólo por cambiar de medida
      if (ref) paraEstimar.push({ material: ref, hojas: (r.hojas.length * largo * ancho) / (HOJA_122.largo * HOJA_122.ancho), piezas: [...medidas.values()] })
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
    canto,
    vetaContinua,
  }
}

/** Para la nota del taller: lo que no cabe y lo que no entra al estimado. */
export const avisosHojas = (h: HojasProyecto) =>
  [
    h.canto && h.lista.some((x) => x.corte) ? `Las piezas ya van ${h.canto} mm más chicas en cada orilla con canto: con el canto pegado quedan a su medida final.` : "",
    h.vetaContinua ? "Los frentes con veta van juntos y en su orden: no los separes, para que el dibujo siga de uno a otro." : "",
    h.noCaben.length ? `No caben en una hoja (van en su propio archivo): ${h.noCaben.slice(0, 6).join(", ")}.` : "",
    h.sinEstimar.length ? `Sin estimar (cotízalo aparte): ${h.sinEstimar.join(", ")}.` : "",
  ].filter(Boolean).join(" ")

/** "7 hojas de Melamina blanca 16 mm (2440 × 1830), 1 hoja de HDF 3 mm (2440 × 1220)" */
export const textoHojas = (h: HojasProyecto) =>
  h.grupos.map((g) => `${g.hojas} ${g.hojas === 1 ? "hoja" : "hojas"} de ${g.nombre} (${g.largo} × ${g.ancho})`).join(", ")
