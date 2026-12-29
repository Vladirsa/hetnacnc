// El Excel de un mueble o de un cuarto. Dos versiones: la de la maderería (lista de corte y compras,
// SIN precios) y la del taller, que además lleva la hoja de costos con sus fórmulas: material, cobros,
// ganancia e IVA dan el mismo precio que la pantalla. Sin pantalla ni navegador.
import { type PiezaMueble, ladosPieza, materialDe } from "@/lib/generador/componentes"
import { piezaSinCanto } from "@/lib/generador/descuentoCanto"
import type { RenglonCosto } from "@/lib/generador/presupuestoMueble"
import { type Fila, type HojaExcel, libroExcel } from "@/lib/generador/xlsx"

import type { LineaCobro, SumaCobros } from "./cobros"
import type { CostoEditor } from "./costoEditor"
import { IVA } from "./precioCliente"

export type RenglonExcel = { nombre: string; cantidad: number; unidad: RenglonCosto["unidad"]; precio: number }
export type DatosExcel = {
  nombre: string
  medidas: string
  piezas: PiezaMueble[]
  copias?: number
  /** número grabado de cada pieza, por su lugar en la lista */
  numeros: (indice: number) => number[]
  /** hacia dónde va la veta de esa pieza; «libre»: se puede girar */
  veta: (p: PiezaMueble) => "largo" | "ancho" | "libre"
  /** mm que se descuentan en cada orilla con canto */
  canto: number
  /** lo que se compra, ya multiplicado por las copias */
  renglones: RenglonExcel[]
  /** la nota de cada herraje de la lista de compra */
  notas?: { nombre: string; nota?: string }[]
  /** la medida de la hoja en que se compra cada tablero */
  hojas?: { nombre: string; largo: number; ancho: number }[]
  /** piezas más grandes que su hoja: no están contadas en los tableros */
  noCaben?: string[]
  cobros: SumaCobros
  margen: number
  iva: boolean
}

const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100
const UNIDAD: Record<RenglonCosto["unidad"], string> = { hoja: "hojas", m: "metros", pieza: "piezas" }
const VETA = { largo: "A lo largo", ancho: "Atravesada", libre: "Sin veta" } as const

/** Los renglones del editor de piezas, en la misma forma que los de «Un mueble». La cubierta que no se compra no sale. */
export const renglonesDeEditor = (c: CostoEditor): RenglonExcel[] => [
  ...c.filas.filter((f) => !f.sinSumar).map((f) => ({ nombre: f.nombre, cantidad: f.hojas, unidad: "hoja" as const, precio: f.precio })),
  ...c.cantos.map((x) => ({ nombre: x.nombre, cantidad: x.metros, unidad: "m" as const, precio: x.precio })),
  ...c.herr.map((h) => ({ nombre: h.nombre, cantidad: h.cantidad, unidad: "pieza" as const, precio: h.cantidad ? h.total / h.cantidad : 0 })),
  ...c.otras.map((o) => ({ nombre: o.nombre, cantidad: o.cantidad, unidad: "pieza" as const, precio: o.unit })),
]

type Corte = { numeros: number[]; nombres: Map<string, number>; material: string; grosor: number; cantidad: number; corte: [number, number]; final: [number, number]; cantos: number[]; veta: string }

/** Las piezas iguales juntas (material, medidas, cantos y veta), como las pide la maderería; de mayor a menor. */
export function cortesDe(d: Pick<DatosExcel, "piezas" | "copias" | "numeros" | "veta" | "canto">): Corte[] {
  const m = new Map<string, Corte>()
  d.piezas.forEach((p, i) => {
    const { a, b } = ladosPieza(p), s = ladosPieza(piezaSinCanto(p, d.canto)), acostada = a >= b
    // una orilla «u» mide b y una «v» mide a: larga es la que mide lo del lado mayor
    const largas = (p.cantoLados || []).filter((l) => (l[0] === "v") === acostada).length
    const cantos = [largas, (p.cantoLados || []).length - largas]
    const final: [number, number] = [r1(Math.max(a, b)), r1(Math.min(a, b))]
    const corte: [number, number] = acostada ? [r1(s.a), r1(s.b)] : [r1(s.b), r1(s.a)]
    const veta = VETA[d.veta(p)], material = materialDe(p.material).nombre, grosor = r1(p.grosor)
    const k = [material, grosor, ...final, ...corte, ...cantos, veta].join("|")
    const g: Corte = m.get(k) ?? { numeros: [], nombres: new Map(), material, grosor, cantidad: 0, corte, final, cantos, veta }
    const nombre = p.nombre.includes(":") ? p.nombre.slice(p.nombre.indexOf(":") + 1).trim() : p.nombre
    g.nombres.set(nombre, (g.nombres.get(nombre) || 0) + 1)
    g.numeros.push(...d.numeros(i))
    g.cantidad += d.copias ?? 1
    m.set(k, g)
  })
  return [...m.values()].sort((x, y) => x.material.localeCompare(y.material, "es") || y.grosor - x.grosor || y.final[0] * y.final[1] - x.final[0] * x.final[1])
}

const cabeza = (d: DatosExcel, titulo: string, nota: string): Fila[] => [
  { celdas: [`${titulo}: ${d.nombre}`], estilo: "titulo" },
  { celdas: [[d.medidas, nota].filter(Boolean).join(" · ")], estilo: "nota" },
]

function hojaCorte(d: DatosExcel): HojaExcel {
  const cortes = cortesDe(d)
  return {
    nombre: "Lista de corte", encabezado: 3,
    anchos: [16, 34, 24, 9, 9, 12, 12, 12, 12, 11, 11, 12],
    formatos: ["texto", "texto", "texto", "decimal", "entero", "decimal", "decimal", "decimal", "decimal", "entero", "entero", "texto"],
    filas: [
      ...cabeza(d, "Lista de corte", d.canto ? `Corta con las medidas «Corte»: ya descuentan ${d.canto} mm de canto` : "Medidas en milímetros"),
      { celdas: ["Números", "Pieza", "Material", "Grosor mm", "Cantidad", "Corte largo mm", "Corte ancho mm", "Final largo mm", "Final ancho mm", "Cantos en largo", "Cantos en ancho", "Veta"], estilo: "encabezado" },
      ...cortes.map((c): Fila => ({ celdas: [c.numeros.sort((a, b) => a - b).join(" "), [...c.nombres].map(([n, k]) => (k > 1 ? `${n} (${k})` : n)).join(", "), c.material, c.grosor, c.cantidad, ...c.corte, ...c.final, c.cantos[0], c.cantos[1], c.veta] })),
    ],
  }
}

function hojaCompras(d: DatosExcel): HojaExcel {
  const nota = (r: RenglonExcel) => {
    const h = r.unidad === "hoja" ? d.hojas?.find((x) => x.nombre === r.nombre) : undefined
    return h ? `Hoja de ${h.largo} × ${h.ancho} mm` : d.notas?.find((n) => n.nombre === r.nombre)?.nota ?? ""
  }
  return {
    nombre: "Compras", encabezado: 3, anchos: [48, 12, 12, 70], formatos: ["texto", "decimal", "texto", "texto"],
    filas: [
      ...cabeza(d, "Compras", "Tableros, canto y herrajes"),
      { celdas: ["Qué", "Cantidad", "Unidad", "Nota"], estilo: "encabezado" },
      ...d.renglones.map((r): Fila => ({ celdas: [r.nombre, r2(r.cantidad), UNIDAD[r.unidad], nota(r)] })),
      ...(d.noCaben?.length ? [{ celdas: [`No caben en su hoja y no están contadas en los tableros: ${[...new Set(d.noCaben)].join(", ")}.`], estilo: "nota" as const }] : []),
    ],
  }
}

const UNIDAD_COBRO: Record<LineaCobro["unidad"], string> = { fijo: "trabajo", mueble: "muebles", metro: "metros" }

function hojaCostos(d: DatosExcel): HojaExcel {
  const filas: Fila[] = [...cabeza(d, "Costos", "Cambia un precio o la ganancia y el total se vuelve a calcular solo. No la mandes al cliente"), { celdas: ["Concepto", "Cantidad", "Unidad", "Precio", "Importe"], estilo: "encabezado" }]
  const renglon = (nombre: string, cantidad: number, unidad: string, precio: number) => {
    const n = filas.length + 1
    filas.push({ celdas: [nombre, r2(cantidad), unidad, precio, { f: `B${n}*D${n}`, v: r2(cantidad * precio) }] })
    return cantidad * precio
  }
  const suma = (titulo: string, desde: number, v: number) => {
    filas.push({ celdas: [titulo, null, null, null, desde > filas.length ? 0 : { f: `SUM(E${desde}:E${filas.length})`, v: r2(v) }], estilo: "total" })
    return filas.length
  }
  let desde = filas.length + 1
  const material = d.renglones.reduce((t, r) => t + renglon(r.nombre, r.cantidad, UNIDAD[r.unidad], r.precio), 0)
  const fMat = suma("Material", desde, material)
  // la mano de obra y la cubierta llevan ganancia; la instalación y el flete se cobran tal cual
  const de = (con: boolean) => d.cobros.lineas.filter((l) => l.si && (l.id === "mo" || l.id === "cub") === con)
  desde = filas.length + 1
  const trabajo = de(true).reduce((t, l) => t + renglon(l.nombre, l.cantidad, UNIDAD_COBRO[l.unidad], l.tarifa), 0)
  const fTrab = suma("Mano de obra y cubierta", desde, trabajo)
  const g = d.margen / 100, ganancia = (material + trabajo) * g
  const fGan = filas.length + 1
  filas.push({ celdas: ["Ganancia", d.margen, "%", null, { f: `(E${fMat}+E${fTrab})*B${fGan}/100`, v: r2(ganancia) }] })
  desde = filas.length + 1
  const aparte = de(false).reduce((t, l) => t + renglon(l.nombre, l.cantidad, UNIDAD_COBRO[l.unidad], l.tarifa), 0)
  const fApa = suma("Instalación y flete, sin ganancia", desde, aparte)
  const sub = material + trabajo + ganancia + aparte, iva = d.iva ? IVA * 100 : 0
  filas.push({ celdas: ["Subtotal", null, null, null, { f: `E${fMat}+E${fTrab}+E${fGan}+E${fApa}`, v: r2(sub) }], estilo: "total" })
  const fSub = filas.length
  filas.push({ celdas: ["IVA", iva, "%", null, { f: `E${fSub}*B${fSub + 1}/100`, v: r2((sub * iva) / 100) }] })
  filas.push({ celdas: ["Precio al cliente", null, null, null, { f: `E${fSub}+E${fSub + 1}`, v: r2(sub * (1 + iva / 100)) }], estilo: "total" })
  const faltan = [...d.renglones.filter((r) => !r.precio).map((r) => r.nombre), ...d.cobros.lineas.filter((l) => l.falta).map((l) => l.nombre)]
  if (faltan.length) filas.push({ celdas: [`Precio sin terminar. Falta el precio de: ${faltan.join(", ")}.`], estilo: "nota" })
  return { nombre: "Costos", encabezado: 3, anchos: [48, 12, 12, 14, 16], formatos: ["texto", "decimal", "texto", "pesos", "pesos"], filas }
}

/** `conCostos`: la del taller. Sin él, la de la maderería: no lleva ningún precio. */
export const hojasExcel = (d: DatosExcel, conCostos: boolean): HojaExcel[] => [hojaCorte(d), hojaCompras(d), ...(conCostos ? [hojaCostos(d)] : [])]
export const excelDeMueble = (d: DatosExcel, conCostos: boolean): Uint8Array => libroExcel(hojasExcel(d, conCostos))
