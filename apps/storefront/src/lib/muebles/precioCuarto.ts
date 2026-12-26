// Precio del material de «Cuarto completo»: las mismas cuentas y los mismos precios guardados que
// usan Un mueble y el editor pieza por pieza (presupuestoMueble.ts). Si el taller no ha puesto el
// suyo, se usa el de referencia; lo que ni así tiene precio se dice, no se calla.
import { HOJA_MELAMINA_16, HOJA_TRIPLAY_15 } from "@/lib/cotizador/referencias-dueno"
import type { PiezaMueble } from "@/lib/generador/componentes"
import { materialReferencia } from "@/lib/generador/hojasFabricar"
import { type RenglonCosto, grupoHoja, renglonesCosto } from "@/lib/generador/presupuestoMueble"

const HOJA_M2 = (1220 * 2440) / 1e6
/** 20 % de desperdicio: el acomodo exacto se hace en «Piezas y descarga». */
const APROVECHA = 0.8

/** Precio de referencia por hoja de 122 × 244: el que dio el dueño y, para MDF y triplay, el del cotizador. */
export function precioHojaReferencia(material: string, grosor: number): number {
  if (material.startsWith("melamina")) return HOJA_MELAMINA_16
  if (material.startsWith("triplay") && Math.round(grosor) === 15) return HOJA_TRIPLAY_15
  if (material === "mdf" || material === "hdf" || material.startsWith("triplay")) {
    const ref = materialReferencia(material.startsWith("triplay") ? "Triplay" : "MDF", grosor)
    return ref && ref.unidad === "hoja" && Math.abs(ref.espesor - grosor) <= 1 ? ref.precio : 0
  }
  return 0
}

type MuebleCuarto = {
  piezas: (Pick<PiezaMueble, "material" | "grosor" | "contorno"> & Pick<Partial<PiezaMueble>, "cantoLados">)[]
  compras: { nombre: string; cantidad: number; precio?: number }[]
  cantoMetros: number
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
  renglones: RenglonCosto[]
}

export function precioCuarto(m: MuebleCuarto, precios: Record<string, unknown>): PrecioCuarto {
  const areas = new Map<string, number>()
  for (const p of m.piezas) {
    const c = p.contorno
    let a = 0
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) a += (c[j][0] - c[i][0]) * (c[j][1] + c[i][1])
    const { nombre } = grupoHoja(p)
    areas.set(nombre, (areas.get(nombre) || 0) + Math.abs(a / 2) / 1e6)
  }
  const hojas = Object.fromEntries([...areas].map(([n, a]) => [n, Math.max(1, Math.ceil(a / HOJA_M2 / APROVECHA))]))
  const renglones = renglonesCosto(m, hojas, m.cantoMetros, precios).map((r): RenglonCosto => {
    if (r.unidad !== "hoja" || r.origen !== "falta") return r
    const [material, grosor] = r.k.split("|")
    const precio = precioHojaReferencia(material, Number(grosor))
    return precio ? { ...r, precio, importe: precio * r.cantidad, origen: "inicio" } : r
  })
  const suma = (u: RenglonCosto["unidad"]) => renglones.reduce((t, r) => (r.unidad === u ? t + r.importe : t), 0)
  const tableros = suma("hoja"), canto = suma("m"), herrajes = suma("pieza")
  return {
    total: tableros + canto + herrajes,
    tableros,
    canto,
    herrajes,
    hojas: Object.values(hojas).reduce((t, n) => t + n, 0),
    aparte: renglones.filter((r) => r.origen === "falta").map((r) => r.nombre),
    renglones,
  }
}
