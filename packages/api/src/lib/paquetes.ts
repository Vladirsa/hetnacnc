// «Arma tu paquete» (pedido de Vlado, 1 dic 2026): mientras más productos
// distintos lleve el cliente, más descuento. Reglas que él decidió:
//
//   - Escalones: 3 productos = 5 %, 6 = 10 %, 9 = 15 %, 12 = 20 %.
//   - Cuenta cada PRODUCTO DISTINTO una vez (no las unidades) y sólo si cuesta
//     $100 o más. No cuentan los gratis, los créditos 3D ni los servicios. Así,
//     11 archivos de $30 no le sacan 20 % a una pieza de $5,000.
//   - Se pueden mezclar talleres. A cada producto se le aplica el MENOR entre el
//     % del escalón y el tope que su vendedor aceptó. La tienda de HETNA acepta
//     todo el escalón; los talleres ponen su tope por producto (parte 2). Un
//     producto sin tope cuenta para llegar al escalón pero no recibe descuento.
//   - Un producto que ya está rebajado cuenta, pero no recibe descuento extra.
//     Los cupones de HETNA (BIENVENIDA, del mes) sí aplican encima, como hoy.
//   - El descuento lo pone el vendedor: el precio del renglón baja y Mercur
//     cobra la comisión sobre el precio ya rebajado (lib/paquetes-carrito.ts).
//
// Este archivo es la regla, pura y probada. Interruptor PAQUETES:
//   off (o vacío) apagado · casa = sólo las cuentas de la casa, para probar en producción · on = todos.

export type Escalon = { min: number; pct: number }
export const ESCALONES: Escalon[] = [
  { min: 3, pct: 5 },
  { min: 6, pct: 10 },
  { min: 9, pct: 15 },
  { min: 12, pct: 20 },
]
export const PRECIO_MINIMO = 100

export type ModoPaquetes = "off" | "casa" | "on"
export function modoPaquetes(): ModoPaquetes {
  const v = String(process.env.PAQUETES || "").trim().toLowerCase()
  if (["on", "1", "true", "si"].includes(v)) return "on"
  if (v === "casa") return "casa"
  return "off"
}

export type LineaPaquete = {
  id: string
  producto: string
  /** Precio de hoy por unidad, sin descuento de paquete */
  base: number
  /** Excluido de origen: gratis, créditos o servicio */
  excluido?: boolean
  /** Ya trae rebaja del vendedor */
  rebajado?: boolean
  /** % máximo que su vendedor acepta (0 = no da descuento) */
  tope: number
}

export type ResultadoPaquete = {
  /** Productos distintos que cuentan */
  contados: number
  /** % del escalón alcanzado (0 si no llega a 3) */
  pct: number
  siguiente: { faltan: number; pct: number } | null
  lineas: { id: string; pct: number; precio: number }[]
}

const redondear = (n: number) => Math.round(n * 100) / 100

export function escalonPara(contados: number): number {
  let pct = 0
  for (const e of ESCALONES) if (contados >= e.min) pct = e.pct
  return pct
}

export function cuenta(l: LineaPaquete): boolean {
  return !l.excluido && Number.isFinite(l.base) && l.base >= PRECIO_MINIMO
}

export function calcularPaquete(lineas: LineaPaquete[]): ResultadoPaquete {
  const productos = new Set(lineas.filter(cuenta).map((l) => l.producto))
  const contados = productos.size
  const pct = escalonPara(contados)
  const prox = ESCALONES.find((e) => e.min > contados) || null
  return {
    contados,
    pct,
    siguiente: prox ? { faltan: prox.min - contados, pct: prox.pct } : null,
    lineas: lineas.map((l) => {
      const p = cuenta(l) && !l.rebajado ? Math.max(0, Math.min(pct, l.tope || 0)) : 0
      return { id: l.id, pct: p, precio: p ? redondear(l.base * (1 - p / 100)) : redondear(l.base) }
    }),
  }
}
