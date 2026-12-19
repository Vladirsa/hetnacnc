// Cuánto cuestan en créditos las herramientas de diseño (muebles, cocina,
// molduras y tallados). Diseñar, ver, editar, cotizar, guardar y «Mandar a
// maquilar» es gratis; se cobra sólo al bajar los archivos para fabricar
// (DXF, planos, lista de corte y etiquetas).
//
// Precio (decisión del dueño, dic 2026; el crédito vale $5 MXN):
//   mueble suelto              10 créditos = $50 MXN
//   proyecto (cocina, cuarto)  10 créditos = $50 MXN
// Los talleres con plan Taller, Pro o Industrial bajan sin pagar (ver
// planIncluyeDescargas). Un diseño de cocina con planos se cobra en México
// miles de pesos; aquí se paga sólo lo que se fabrica.

export type HerramientaDiseno = "mueble" | "cocina" | "moldura" | "tallado"

// Fijos (la tienda los repite en sus textos: apps/storefront/src/lib/hetna/precios-diseno.ts)
export const CREDITOS_MUEBLE = 10
export const CREDITOS_PROYECTO = 10
export const CREDITOS_MOLDURA = 1
export const CREDITOS_TALLADO = 2
// créditos de regalo al abrir la cuenta ($25): ya no alcanzan para bajar un diseño (10); falta que el dueño decida si los sube
export const CREDITOS_BIENVENIDA = Number(process.env.CREDITOS_BIENVENIDA ?? 5)
// diseños que cada cliente puede guardar en su cuenta (gratis)
export const MAX_DISENOS_GUARDADOS = Number(process.env.DISENO_MAX_GUARDADOS) || 50

// `piezas` ya no cambia el precio (se deja por compatibilidad con los clientes viejos)
export function creditosDescarga(herramienta: HerramientaDiseno, _piezas?: number): number {
  if (herramienta === "moldura") return CREDITOS_MOLDURA
  if (herramienta === "tallado") return CREDITOS_TALLADO
  return herramienta === "cocina" ? CREDITOS_PROYECTO : CREDITOS_MUEBLE
}

// Planes DE PAGO que incluyen bajar los diseños de muebles y cocinas sin costo.
// La prueba de 14 días del Cotizador no cuenta (ver planDePagoDelCliente). Las
// molduras y los tallados se cobran siempre.
export const PLANES_CON_DESCARGAS = ["taller", "pro", "industrial"]
export const planIncluyeDescargas = (plan: string | null | undefined) => PLANES_CON_DESCARGAS.includes(String(plan || "").toLowerCase())
export const herramientaConPlan = (h: HerramientaDiseno) => h === "mueble" || h === "cocina"
