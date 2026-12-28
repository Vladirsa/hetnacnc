// La mano de obra, la ganancia, el IVA y «Poner este precio en el PDF» viajan a la cuenta junto
// con los precios del material (mismo lugar en el servidor, claves con «v:»). En el navegador
// siguen en «hetna-presupuesto», con los demás datos del presupuesto. Sin pantalla ni red: lo
// usa components/hetna/cam/muebles/usePreciosCuenta.ts.
import { cobrosGuardados } from "./cobros"
import { type NotaPrecios, type Precios, juntarPrecios } from "./preciosCuenta"
import { guardarVenta, numeroEscrito, ventaValida } from "./precioCliente"

const PRE = "v:"
const PRE_COBRO = "v:c:" // mano de obra, cubierta, instalación y flete (cobros.ts)
const CAMPOS = ["manoObra", "margen", "iva", "enPdf"] as const

const objeto = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
const centavos = (n: number) => String(Math.round(n * 100) / 100)
const hayVenta = (p: Precios) => Object.keys(p).some((k) => k.startsWith(PRE_COBRO)) || CAMPOS.some((c) => p[PRE + c] !== undefined)

/** Separa lo de «v:» de los precios del material. */
export function separar(p: Precios): { precios: Precios; venta: Precios } {
  const precios: Precios = {}, venta: Precios = {}
  for (const [k, v] of Object.entries(p)) (k.startsWith(PRE) ? venta : precios)[k] = v
  return { precios, venta }
}

/** Lo guardado en «hetna-presupuesto», como viaja a la cuenta. Lo que nunca se ha puesto no viaja. */
export function ventaACuenta(presupuesto: unknown): Precios {
  const g = objeto(presupuesto), v = ventaValida(g), r: Precios = {}
  if (g.manoObra !== undefined) r["v:manoObra"] = centavos(v.manoObra)
  if (g.margen !== undefined) r["v:margen"] = centavos(v.margen)
  if (g.iva !== undefined) r["v:iva"] = v.iva ? "1" : "0"
  if (g.enPdf !== undefined) r["v:enPdf"] = g.enPdf === true ? "1" : "0"
  for (const [k, v] of Object.entries(cobrosGuardados(g))) r[PRE_COBRO + k] = v
  return r
}

/** «hetna-presupuesto» con lo de la cuenta puesto. Taller, teléfono, anticipo… se quedan como estaban. */
export function ventaDeCuenta(presupuesto: unknown, p: Precios): Record<string, unknown> {
  const { manoObra: _m, manoObraTxt: _mt, margen: _g, margenTxt: _gt, iva: _i, enPdf: _e, cobros: _c, ...resto } = objeto(presupuesto)
  if (!hayVenta(p)) return resto
  const margen = p["v:margen"], enPdf = p["v:enPdf"]
  const cobros = cobrosGuardados({ cobros: Object.fromEntries(Object.entries(p).filter(([k]) => k.startsWith(PRE_COBRO)).map(([k, v]) => [k.slice(PRE_COBRO.length), v])) })
  return {
    ...guardarVenta(resto, ventaValida({ manoObra: numeroEscrito(p["v:manoObra"]), margen, iva: p["v:iva"] !== "0" })),
    ...(enPdf === undefined ? {} : { enPdf: enPdf === "1" }),
    ...(Object.keys(cobros).length ? { cobros } : {}),
  }
}

/**
 * Igual que juntarPrecios, con un cuidado: la primera vez que este equipo sincroniza la mano de
 * obra y la cuenta ya la tiene (de otro equipo), vale la de la cuenta y no la vieja de aquí.
 */
export function juntarConVenta(o: { nota: NotaPrecios; cuenta: string; aqui: Precios; alla: Precios }): Precios {
  const primera = o.nota.cuenta === o.cuenta && !hayVenta(o.nota.base) && hayVenta(o.alla)
  return juntarPrecios(primera ? { ...o, aqui: separar(o.aqui).precios } : o)
}
