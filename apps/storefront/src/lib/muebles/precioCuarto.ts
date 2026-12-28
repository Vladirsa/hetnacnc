// Precio del material de «Cuarto completo»: las mismas cuentas y los mismos precios guardados que
// usan Un mueble y el editor pieza por pieza (presupuestoMueble.ts). Si el taller no ha puesto el
// suyo, se usa el de referencia; lo que ni así tiene precio se dice, no se calla.
//
// Las hojas son las del acomodo real, cada tablero en su hoja de compra (hojasFabricar.ts): la
// misma cuenta que llevan el PDF, las etiquetas y los archivos de Mandar a maquilar.
import { type PiezaMueble, materialDe } from "@/lib/generador/componentes"
import { esDeFrentes } from "@/lib/generador/escenaMuebles"
import { type CuentaHojas, type OpcionesAcomodo, cuentaDeHojas } from "@/lib/generador/hojasFabricar"
import { HOJAS_DE_TABLERO, type HojaDeGrupo, type MuebleParaPrecio, type RenglonCosto, baseDeGrupo, claveGrupo, claveHoja, hojasDeCompra, medidaHoja, medidasDeHoja, precioHojaReferencia, renglonesCosto } from "@/lib/generador/presupuestoMueble"

// el precio de referencia vive en presupuestoMueble.ts (uno solo para todas las pantallas)
export { precioHojaReferencia }

/**
 * Los renglones del costo como los enseñan Cuarto completo y el editor pieza por pieza. Sin precio
 * del taller vale el de referencia (renglonesCosto ya lo pone); aquí además vuelve a valer cuando
 * la casilla del editor se dejó en blanco. La referencia es de la hoja de 1.22 × 2.44: en otra
 * medida el taller pone su precio y, mientras, el renglón queda «falta».
 */
export function renglonesConReferencia(m: MuebleParaPrecio, hojas: Record<string, number>, metrosCanto: number, precios: Record<string, unknown>, hoja?: HojaDeGrupo): RenglonCosto[] {
  return renglonesCosto(m, hojas, metrosCanto, precios, undefined, hoja).map((r): RenglonCosto => {
    if (r.unidad !== "hoja" || r.origen !== "falta") return r
    const [material, grosor, otraMedida] = r.k.split("|")
    const precio = otraMedida ? 0 : precioHojaReferencia(material, Number(grosor))
    return precio ? { ...r, precio, importe: precio * r.cantidad, origen: "inicio" } : r
  })
}

/** El tablero de un renglón de hoja (material y grosor), sin la medida de la hoja: como lo conoce Mis materiales. */
export const tableroDeRenglon = (k: string) => k.split("|").slice(0, 2).join("|")

/**
 * Los tableros que en el diseño son todo cubierta. Cuando el taller cobra una cubierta de otro material
 * (granito, cuarzo…) esa madera no se compra: ni suma ni le falta precio. Un tablero que además lleva
 * otras piezas sí se compra. La regla es una para los dos pasos de Cuarto completo.
 */
export function tablerosDeCubierta(piezas: Pick<PiezaMueble, "material" | "grosor" | "rol">[]): Set<string> {
  const deCubierta = new Set<string>(), deOtras = new Set<string>()
  for (const p of piezas) (p.rol === "cubierta" ? deCubierta : deOtras).add(baseDeGrupo(claveGrupo(p.material, p.grosor)))
  for (const t of deOtras) deCubierta.delete(t)
  return deCubierta
}

type MuebleCuarto = {
  piezas: PiezaMueble[]
  compras: { nombre: string; cantidad: number; precio?: number }[]
  cantoMetros: number
}

/** Lo que el taller fija para cortar: mm que descuenta en cada orilla con canto y separación entre piezas en la hoja. */
export type ReglasCorte = { gruesoCanto?: number; separacion?: number }
/** Con qué se cuenta el costo. `sinCubierta`: el taller cobra una cubierta de otro material (granito, cuarzo…) y la de madera del diseño no se compra. */
export type ReglasCosto = ReglasCorte & { sinCubierta?: boolean }
/**
 * Cómo se acomoda Cuarto completo: cada tablero en su hoja de compra (la que marcó el taller en Mis
 * materiales), con veta donde el tablero la trae y con las reglas de corte del taller. El costo, el
 * PDF, las etiquetas y Mandar a maquilar usan estas mismas opciones: por eso dan las mismas hojas.
 */
export function opcionesCuarto(precios: Record<string, unknown>, r: ReglasCorte = {}): OpcionesAcomodo {
  return { hojaDe: hojasDeCompra(precios), conVeta: (material) => materialDe(material).veta, canto: r.gruesoCanto || 0, ...(r.separacion ? { separacion: r.separacion } : {}) }
}

/** Un tablero del proyecto con su hoja de compra y las hojas que pide. */
export type TableroCuarto = {
  /** como lo conoce Mis materiales (material y grosor): con esta clave se cambia su hoja de compra */
  base: string
  nombre: string
  /** "2440x1220" */
  hoja: string
  /** "1.22 × 2.44 m" */
  medida: string
  hojas: number
  piezas: number
  /** piezas más grandes que la hoja: no están contadas */
  noCaben: string[]
  /** si algo no cabe: la medida de hoja más chica de la lista en la que sí cabría ("2750x1830"); null si en ninguna */
  sugerida?: string | null
  /** su renglón del costo: la clave con la que se guarda su precio (el de esa medida de hoja), el precio y de dónde salió */
  k: string
  precio: number
  importe: number
  origen: RenglonCosto["origen"]
  /** es la cubierta de madera y se cobra otra: sigue en las hojas (los archivos la cortan), pero ni suma ni le falta precio */
  sinSumar?: true
}

/**
 * La medida de hoja más chica (de la lista, mayor que la de hoy) en la que caben por sus medidas las
 * piezas que hoy no caben; null si en ninguna. Las piezas vienen como las nombra el acomodo:
 * «Costado (2600 × 600 mm)». `margen` = orilla de la hoja que no se usa.
 */
export function hojaDondeCaben(noCaben: string[], actual: string, margen = 10): string | null {
  const medidas = noCaben.map((n) => n.match(/\((\d+) × (\d+) mm\)$/)).filter((x): x is RegExpMatchArray => !!x).map((x) => [Math.max(Number(x[1]), Number(x[2])), Math.min(Number(x[1]), Number(x[2]))])
  if (!medidas.length) return null
  const largo = Math.max(...medidas.map((x) => x[0])), ancho = Math.max(...medidas.map((x) => x[1]))
  const area = (h: { largo: number; ancho: number }) => h.largo * h.ancho
  const hoy = medidasDeHoja(actual)
  return [...HOJAS_DE_TABLERO].sort((a, b) => area(a) - area(b)).find((h) => area(h) > area(hoy) && h.largo - 2 * margen >= largo && h.ancho - 2 * margen >= ancho)?.id ?? null
}

export type PrecioCuarto = {
  total: number
  tableros: number
  canto: number
  herrajes: number
  /** hojas de todos los tableros, tengan precio o no */
  hojas: number
  /** nombres de lo que no tiene precio y no está sumado */
  aparte: string[]
  /** lo que suma en el total */
  renglones: RenglonCosto[]
  /** cada tablero con su hoja de compra y sus hojas */
  porTablero: TableroCuarto[]
  /** piezas que no caben en la hoja de su tablero (no están en ninguna hoja ni en el costo) */
  noCaben: string[]
  /** cuántas cosas le faltan al total: lo que no tiene precio y, si hay, las piezas que no caben */
  faltan: number
}

export function precioCuarto(m: MuebleCuarto, precios: Record<string, unknown>, o: ReglasCosto & { /** el acomodo ya hecho con opcionesCuarto (para no repetirlo) */ cuenta?: CuentaHojas } = {}): PrecioCuarto {
  const compra = hojasDeCompra(precios)
  const cuenta = o.cuenta ?? cuentaDeHojas(m.piezas, opcionesCuarto(precios, o))
  const hojas = Object.fromEntries(cuenta.tableros.map((t) => [t.nombre, t.hojas]))
  const todos = renglonesConReferencia(m, hojas, m.cantoMetros, precios, compra.deGrupo)
  // un tablero propio puede venir en dos grupos (su grosor y el de las cajas de cajón): es un solo tablero
  const porBase = new Map<string, TableroCuarto>()
  for (const t of cuenta.tableros) {
    const base = baseDeGrupo(t.clave)
    const ya = porBase.get(base)
    if (ya) {
      ya.hojas += t.hojas
      ya.piezas += t.piezas
      ya.noCaben.push(...t.noCaben)
      continue
    }
    const hoja = t.hoja.id ?? medidasDeHoja(compra.deGrupo(t.clave)).id
    const r = todos.find((x) => x.unidad === "hoja" && x.k === claveHoja(base, hoja))
    porBase.set(base, { base, nombre: t.nombre, hoja, medida: medidaHoja(hoja), hojas: t.hojas, piezas: t.piezas, noCaben: [...t.noCaben], k: claveHoja(base, hoja), precio: r?.precio ?? 0, importe: r?.importe ?? 0, origen: r?.origen ?? "falta" })
  }
  for (const t of porBase.values()) if (t.noCaben.length) t.sugerida = hojaDondeCaben(t.noCaben, t.hoja)
  // se cobra otra cubierta: el tablero que es todo cubierta no se compra
  const sinComprar = o.sinCubierta ? tablerosDeCubierta(m.piezas) : new Set<string>()
  for (const t of porBase.values()) {
    if (!sinComprar.has(t.base)) continue
    t.sinSumar = true
    t.importe = 0
  }
  const renglones = todos.filter((r) => r.unidad !== "hoja" || !sinComprar.has(tableroDeRenglon(r.k)))
  const noCaben = sinComprar.size ? [...porBase.values()].flatMap((t) => (t.sinSumar ? [] : t.noCaben)) : cuenta.noCaben
  const suma = (u: RenglonCosto["unidad"]) => renglones.reduce((t, r) => (r.unidad === u ? t + r.importe : t), 0)
  const tableros = suma("hoja"), canto = suma("m"), herrajes = suma("pieza")
  const aparte = renglones.filter((r) => r.origen === "falta").map((r) => r.nombre)
  return {
    total: tableros + canto + herrajes,
    tableros,
    canto,
    herrajes,
    hojas: cuenta.hojas,
    aparte,
    renglones,
    porTablero: [...porBase.values()],
    noCaben,
    faltan: aparte.length + (noCaben.length ? 1 : 0),
  }
}

/** Lo que costaría el mismo diseño con los frentes del material del cuerpo (para comparar; el diseño no cambia). */
export function precioUnSoloMaterial(m: MuebleCuarto, material: string, precios: Record<string, unknown>, reglas: ReglasCosto = {}): PrecioCuarto {
  return precioCuarto({ ...m, piezas: m.piezas.map((p) => (esDeFrentes(p) ? { ...p, material } : p)) }, precios, reglas)
}
