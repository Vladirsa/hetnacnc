// Panel del taller > Mis precios (dic 2026).
//
// El taller pone SUS precios para el estimado que el cliente ve junto a su
// nombre al cotizar (apps/storefront: lib/hetna/estimado.ts y TalleresCerca):
//   - corte (láser, router, plasma): $/m² general y por material, $/metro de
//     corte y pedido mínimo;
//   - maquinado y torno: $/hora y preparación; impresión 3D: $/cm³ o $/g;
//   - descuentos por cantidad.
// Se guardan donde siempre: seller.metadata.perfil.tarifas (una sola fuente; el
// "Perfil del taller" ya no las edita). El taller que usa la app del Cotizador
// tiene además su motor completo (cotizador-motor.ts), que es el del precio firme.
//
// Los "sugeridos" no son cifras nuevas: salen del estimador de referencia de
// HETNA (estimador-referencia.ts, con los ajustes del dueño), que es lo que el
// cliente ve hoy cuando el taller no ha puesto precio.
import { type ConfigPrecios, type MaterialRef, type TipoMaquina, estimar, materialesPara, piezaAMano } from "./estimador-referencia"

export const FAMILIAS = ["mdf", "madera", "melamina", "acrilico", "pvc", "aluminio", "acero", "inox"] as const
export type Familia = (typeof FAMILIAS)[number]
export const NOMBRE_FAMILIA: Record<Familia, string> = {
  mdf: "MDF", madera: "Madera / triplay", melamina: "Melamina", acrilico: "Acrílico", pvc: "PVC espumado", aluminio: "Aluminio", acero: "Acero", inox: "Acero inoxidable",
}
// clave del material de referencia de cada familia
const CLAVE_REF: Record<Familia, string> = { mdf: "mdf", madera: "triplay", melamina: "melamina", acrilico: "acrilico", pvc: "pvc", aluminio: "aluminio", acero: "acero", inox: "inox" }

export const PROCESOS_CORTE: { proceso: string; servicio: TipoMaquina }[] = [
  { proceso: "Corte láser", servicio: "laser_co2" },
  { proceso: "Corte CNC", servicio: "router" },
  { proceso: "Corte plasma", servicio: "plasma" },
]
export const PROCESOS_3D = ["Maquinado CNC", "Torno CNC", "Impresión 3D"] as const
const CAMPOS_3D = ["hora", "preparacion", "cm3", "gramo"] as const

export class ErrorPrecios extends Error {}

const TOPE = 1_000_000
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^\d.]/g, ""))
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n * 100) / 100, TOPE) : 0
}

// Espesor más común de cada material por máquina (los mismos de la cotización
// rápida de la tienda, lib/cotizador/rapido.ts). Sin esto la referencia salía
// con la hoja más delgada (MDF 3 mm en router) y quedaba baja.
const ESPESOR_COMUN: Partial<Record<TipoMaquina, Partial<Record<Familia, number>>>> = {
  laser_co2: { mdf: 3, madera: 6, acrilico: 3 },
  router: { mdf: 6, madera: 12, acrilico: 6, aluminio: 3 },
  plasma: { acero: 3.2, aluminio: 3 },
}

/** Material de referencia de una familia para una máquina (su espesor más común), o null si esa máquina no lo corta. */
export function materialRef(servicio: TipoMaquina, f: Familia): MaterialRef | null {
  const lista = materialesPara(servicio).filter((m) => m.clave === CLAVE_REF[f])
  return lista.find((m) => m.espesor === ESPESOR_COMUN[servicio]?.[f]) || lista[0] || null
}

export type Sugerido = { familia: Familia; nombre: string; con: string; m2: number }

/** Lo que HETNA estima hoy por 1 m² (pieza de 1 × 1 m, una pieza) de cada material, por proceso. */
export function sugeridos(cfg?: ConfigPrecios | null): Record<string, Sugerido[]> {
  const out: Record<string, Sugerido[]> = {}
  for (const { proceso, servicio } of PROCESOS_CORTE) {
    out[proceso] = []
    for (const f of FAMILIAS) {
      const material = materialRef(servicio, f)
      if (!material) continue
      const e = estimar({ servicio, pieza: piezaAMano(1000, 1000, 0, "normal", false), material, cantidad: 1, cfg })
      if (e.ok && e.total > 0) out[proceso].push({ familia: f, nombre: NOMBRE_FAMILIA[f], con: material.nombre, m2: Math.round(e.total / 10) * 10 })
    }
  }
  return out
}

function descuentos(v: unknown) {
  const out: { desde: number; pct: number }[] = []
  for (const d of Array.isArray(v) ? v : []) {
    const desde = Math.floor(num(d?.desde))
    const pct = num(d?.pct)
    if (desde >= 2 && pct >= 1 && pct <= 50 && !out.some((x) => x.desde === desde)) out.push({ desde, pct })
  }
  return out.sort((a, b) => a.desde - b.desde).slice(0, 3)
}

/** Lo que manda el panel → tarifas limpias (sólo procesos y campos conocidos, números en rango). */
export function normalizarTarifas(cuerpo: any): Record<string, any> {
  const t = cuerpo?.tarifas
  if (!t || typeof t !== "object" || Array.isArray(t)) throw new ErrorPrecios("Faltan los precios.")
  const ds = descuentos(cuerpo?.descuentos)
  const out: Record<string, any> = {}
  for (const { proceso } of PROCESOS_CORTE) {
    const o = t[proceso] || {}
    const m2 = num(o.m2), metro = num(o.metro), minimo = num(o.minimo)
    const materiales: Record<string, number> = {}
    for (const f of FAMILIAS) if (num(o.materiales?.[f]) > 0) materiales[f] = num(o.materiales[f])
    const hay = Object.keys(materiales).length > 0
    if (!(m2 > 0 || metro > 0 || hay)) continue
    out[proceso] = { m2, ...(metro ? { metro } : {}), minimo, ...(hay ? { materiales } : {}) }
  }
  for (const proceso of PROCESOS_3D) {
    const o = t[proceso] || {}
    const v: Record<string, number> = {}
    for (const c of CAMPOS_3D) if (num(o[c]) > 0) v[c] = num(o[c])
    if (!(v.hora > 0 || v.cm3 > 0 || v.gramo > 0)) continue
    out[proceso] = { m2: 0, minimo: num(o.minimo), ...v }
  }
  if (ds.length) for (const k of Object.keys(out)) out[k].descuentos = ds
  return out
}

/** ¿Cobra el dibujo o diseño? "no" | "si" (aparte) | "descuenta" (lo cobra y lo descuenta si fabrica). null = no lo ha dicho. */
export function normalizarDiseno(v: any): { cobra: "no" | "si" | "descuenta"; desde?: number } | null {
  if (!v || !["no", "si", "descuenta"].includes(v.cobra)) return null
  const desde = Math.round(num(v.desde))
  return { cobra: v.cobra, ...(v.cobra !== "no" && desde > 0 ? { desde } : {}) }
}

const meta = (m: any) => (typeof m === "string" ? JSON.parse(m) : m) || {}

export async function leerMisPrecios(knex: any, sellerId: string, cfg?: ConfigPrecios | null) {
  const s = await knex("seller").where({ id: sellerId }).first("handle", "metadata")
  const perfil = meta(s?.metadata).perfil || {}
  const tarifas = perfil.tarifas && typeof perfil.tarifas === "object" ? perfil.tarifas : {}
  const servicios: string[] = Array.isArray(perfil.servicios) ? perfil.servicios : []
  // El estimado junto al taller sale hoy sólo en corte: el avance cuenta esos procesos
  const corte = PROCESOS_CORTE.map((p) => p.proceso)
  const hace = corte.filter((p) => servicios.includes(p))
  return {
    handle: s?.handle || null,
    tarifas,
    diseno: normalizarDiseno(perfil.diseno),
    servicios,
    procesos_corte: PROCESOS_CORTE.map((p) => p.proceso),
    procesos_3d: [...PROCESOS_3D],
    sugeridos: sugeridos(cfg),
    // de = procesos de corte que dice que hace; perfil_vacio = todavía no dice qué hace (taller nuevo)
    avance: { con_precio: (hace.length ? hace : corte).filter((p) => tarifas[p]).length, de: hace.length, perfil_vacio: servicios.length === 0 },
  }
}

export async function guardarMisPrecios(knex: any, sellerId: string, cuerpo: any) {
  const tarifas = normalizarTarifas(cuerpo)
  const diseno = normalizarDiseno(cuerpo?.diseno)
  // Sólo se tocan perfil.tarifas y perfil.diseno: lo demás del perfil queda como está
  await knex.raw(
    `update seller set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{perfil}', coalesce(metadata->'perfil', '{}'::jsonb) || jsonb_build_object('tarifas', ?::jsonb, 'diseno', ?::jsonb)) where id = ?`,
    [JSON.stringify(tarifas), JSON.stringify(diseno), sellerId]
  )
  return { tarifas, diseno }
}

