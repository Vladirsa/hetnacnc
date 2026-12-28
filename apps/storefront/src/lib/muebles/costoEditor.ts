// El costo del editor pieza por pieza (el paso 2 de Cuarto completo, Diseño libre y «Editar pieza por
// pieza»): los mismos renglones y los mismos precios que «Diseñar» (precioCuarto.ts), con las hojas
// que acomoda el propio editor. Sin pantalla ni navegador.
import { type PiezaMueble, materialDe } from "@/lib/generador/componentes"
import { type HojaDeGrupo, type MuebleParaPrecio, baseDeGrupo, medidasDeHoja } from "@/lib/generador/presupuestoMueble"

import { renglonesConReferencia, tableroDeRenglon, tablerosDeCubierta } from "./precioCuarto"

type Opciones = {
  /** el acomodo del editor, un grupo por tablero; null si el mueble tiene errores: las hojas se estiman por superficie */
  acomodo: { grupos: { k: string; r: { hojas: unknown[]; noCaben: string[] } }[] } | null
  /** cuántas veces se fabrica el diseño */
  veces?: number
  /** la hoja en que se compra cada tablero */
  medidaDe?: HojaDeGrupo
  /** se cobra una cubierta de otro material: la de madera no se compra */
  sinCubierta?: boolean
}

export function costoEditor(m: MuebleParaPrecio & { piezas: PiezaMueble[] }, precios: Record<string, unknown>, { acomodo, veces = 1, medidaDe, sinCubierta = false }: Opciones) {
  const grupos = new Map<string, { nombre: string; area: number }>()
  for (const p of m.piezas) {
    const g = Math.round(p.grosor * 10) / 10
    const k = `${p.material}|${g}`
    if (!grupos.has(k)) grupos.set(k, { nombre: `${materialDe(p.material).nombre} ${g} mm`, area: 0 })
    let a = 0
    const c = p.contorno
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) a += (c[j][0] - c[i][0]) * (c[j][1] + c[i][1])
    grupos.get(k)!.area += Math.abs(a / 2) / 1e6
  }
  const estandar = medidasDeHoja(""), hojaM2 = (estandar.largo * estandar.ancho) / 1e6
  // las hojas de cada grupo: las del acomodo real (si el mueble tiene errores no hay acomodo: por superficie)
  const hojasDe: Record<string, number> = {}
  for (const [k, g] of grupos) hojasDe[g.nombre] = acomodo?.grupos.find((x) => x.k === k)?.r.hojas.length ?? Math.max(1, Math.ceil((g.area * veces) / hojaM2 / 0.8))
  const madera = sinCubierta ? tablerosDeCubierta(m.piezas) : new Set<string>()
  const rs = renglonesConReferencia({ piezas: m.piezas, compras: m.compras.map((c) => ({ ...c, cantidad: c.cantidad * veces })) }, hojasDe, 0, precios, medidaDe).map((r) => (r.unidad === "hoja" && madera.has(tableroDeRenglon(r.k)) ? { ...r, importe: 0, sinSumar: true as const } : { ...r, sinSumar: undefined }))
  const filas = rs.filter((r) => r.unidad === "hoja").map((r) => {
    const h = medidasDeHoja(r.k.split("|")[2] ?? "")
    return { k: r.k, nombre: r.nombre, hojas: r.cantidad, exacto: !!acomodo, precio: r.precio, total: r.importe, inicio: r.origen === "inicio" ? String(r.precio) : undefined, m2: (h.largo * h.ancho) / 1e6, /** la cubierta de madera cuando se cobra otra: sigue en las hojas, no en el costo */ sinSumar: r.sinSumar }
  })
  // el canto: un renglón general y, si el taller le puso precio al canto de un tablero, el suyo aparte
  const cantos = rs.filter((r) => r.unidad === "m").map((r) => ({ k: r.k, nombre: r.nombre, metros: r.cantidad, precio: r.precio, total: r.importe, inicio: r.origen === "inicio" ? String(r.precio) : undefined }))
  const piezas = rs.filter((r) => r.unidad === "pieza")
  const herr = piezas.filter((r) => r.origen === "herraje").map((r) => ({ nombre: r.nombre, cantidad: r.cantidad, total: r.importe }))
  // Ronda 7 (Héctor): bisagras, jaladeras y demás compras sin precio quedaban fuera del costo.
  // Ahora cada una lleva su precio unitario editable; sin precio cuenta como "falta precio".
  const otras = piezas.filter((r) => r.origen !== "herraje").map((r) => ({ k: r.k, nombre: r.nombre, cantidad: r.cantidad, unit: r.precio, total: r.importe, inicio: r.origen === "inicio" ? String(r.precio) : undefined }))
  // sumado en el mismo orden que precioCuarto.ts: así no difieren ni un centavo al redondear
  const suma = (u: (typeof rs)[number]["unidad"]) => rs.reduce((t, r) => (r.unidad === u ? t + r.importe : t), 0)
  const total = suma("hoja") + suma("m") + suma("pieza")
  const faltan = rs.some((r) => r.origen === "falta" && !r.sinSumar)
  /** piezas más grandes que su hoja: no están en ninguna ni en el costo */
  const noCaben = (acomodo?.grupos ?? []).flatMap((g) => (madera.has(baseDeGrupo(g.k)) ? [] : g.r.noCaben))
  return { filas, cantos, herr, otras, total, faltan, veces, noCaben }
}
export type CostoEditor = ReturnType<typeof costoEditor>

/** Los materiales para la cotización con desglose: sólo lo que suma en el costo. */
export function partidasDeCosto(c: CostoEditor): { concepto: string; importe: number }[] {
  return [
    ...c.filas.filter((f) => f.precio && !f.sinSumar).map((f) => ({ concepto: `${f.nombre} (${f.hojas} ${f.hojas === 1 ? "hoja" : "hojas"})`, importe: f.total })),
    ...c.cantos.filter((x) => x.precio).map((x) => ({ concepto: `${x.nombre} (${x.metros} m)`, importe: x.total })),
    ...(c.herr.length || c.otras.some((o) => o.unit) ? [{ concepto: "Herrajes", importe: c.herr.reduce((t, h) => t + h.total, 0) + c.otras.reduce((t, o) => t + o.total, 0) }] : []),
  ]
}
