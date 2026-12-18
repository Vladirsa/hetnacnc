// Biblioteca de herrajes de unión (como en los plugins de carpintería): cada
// herraje dice qué barrenos lleva en la unión de dos tableros y cuánto cuesta.
//
// En una unión, Q es el tablero que llega con su canto a la cara de P:
//  - caraP: barreno en la cara de P, al centro del grueso de Q (perno, confirmat, taquete).
//  - cantoQ: barreno en el canto de Q, hacia adentro.
//  - caraQ: barreno en la cara de Q a L mm de su orilla (la caja del minifix o del Rafix).
//  - acompañante: otro herraje (un taquete) a C mm, con sus propios barrenos.
// Se ponen a "borde" mm de cada orilla de la unión y repartidos a no más de
// "separacion" mm; con sistema 32 las separaciones son múltiplos de 32 mm.
// Un barreno con prof 0 es pasado (atraviesa el tablero).

export type Agujero = { d: number; prof: number; capa?: string }
export type DefHerraje = {
  id: string
  nombre: string
  compra: string // cómo aparece en la lista de compra
  precio: number // por pieza, en pesos (0 = sin precio)
  borde: number
  separacion: number
  sistema32: boolean
  minimo: number // herrajes por unión, al menos
  largoMinQ?: number // el tablero que llega debe medir al menos esto (mm)
  caraP?: Agujero
  cantoQ?: Agujero
  caraQ?: Agujero & { L: number }
  acompanante?: { C: number; compra: string; precio: number; caraP?: Agujero; cantoQ?: Agujero }
  nota?: string
}

export const HERRAJES_BASE: DefHerraje[] = [
  {
    id: "minifix-taquete",
    nombre: "Minifix 15 + taquete",
    compra: "Minifix 15 mm (caja y perno)",
    precio: 6,
    borde: 50,
    separacion: 320,
    sistema32: true,
    minimo: 1,
    largoMinQ: 80,
    caraP: { d: 8, prof: 11 },
    cantoQ: { d: 8, prof: 34 },
    caraQ: { d: 15, prof: 13.5, L: 34 },
    acompanante: { C: 32, compra: "Taquete de madera 8 × 30", precio: 0.5, caraP: { d: 8, prof: 12 }, cantoQ: { d: 8, prof: 25 } },
    nota: "Se arma y desarma: cocinas y closets.",
  },
  {
    id: "minifix",
    nombre: "Minifix 15 sencillo",
    compra: "Minifix 15 mm (caja y perno)",
    precio: 6,
    borde: 50,
    separacion: 320,
    sistema32: true,
    minimo: 1,
    largoMinQ: 80,
    caraP: { d: 8, prof: 11 },
    cantoQ: { d: 8, prof: 34 },
    caraQ: { d: 15, prof: 13.5, L: 34 },
  },
  {
    id: "confirmat",
    nombre: "Confirmat 7 × 50",
    compra: "Tornillo confirmat 7 × 50",
    precio: 1.5,
    borde: 50,
    separacion: 320,
    sistema32: false,
    minimo: 1,
    caraP: { d: 7, prof: 0 },
    cantoQ: { d: 5, prof: 45 },
    nota: "Broca escalonada; avellana la cara de afuera.",
  },
  {
    id: "taquete",
    nombre: "Taquete 8 × 30 con pegamento",
    compra: "Taquete de madera 8 × 30",
    precio: 0.5,
    borde: 40,
    separacion: 200,
    sistema32: true,
    minimo: 2,
    caraP: { d: 8, prof: 12 },
    cantoQ: { d: 8, prof: 25 },
  },
  {
    id: "rafix",
    nombre: "Rafix 20 (conector de repisa)",
    compra: "Conector Rafix 20",
    precio: 9,
    borde: 50,
    separacion: 400,
    sistema32: true,
    minimo: 1,
    caraP: { d: 5, prof: 11 },
    caraQ: { d: 20, prof: 12.5, L: 9.5 },
    nota: "Revisa las medidas con tu proveedor: varían por marca.",
  },
  {
    id: "tornillo",
    nombre: "Tornillo para madera 4 × 40",
    compra: "Tornillo para madera 4 × 40",
    precio: 0.4,
    borde: 50,
    separacion: 250,
    sistema32: false,
    minimo: 2,
    caraP: { d: 4, prof: 0 },
    cantoQ: { d: 2.5, prof: 30 },
    nota: "El más económico; avellana por fuera.",
  },
]

// soportes de repisa movible (sistema 32): dos filas de barrenos en cada costado
export type DefSoporte = { d: number; prof: number; delFrente: number; deAtras: number; paso: number; margen: number; precio: number; compra: string }
export const SOPORTE_BASE: DefSoporte = { d: 5, prof: 12, delFrente: 37, deAtras: 37, paso: 32, margen: 100, precio: 0.8, compra: "Soporte de repisa (pin) Ø5" }

// las uniones de siempre, como herrajes de la biblioteca
export const HERRAJE_DE_UNION: Record<string, string> = { confirmat: "confirmat", minifix: "minifix-taquete", taquete: "taquete" }
export const herrajeDe = (id: string | undefined, lista: DefHerraje[] = HERRAJES_BASE) => lista.find((h) => h.id === id) || HERRAJES_BASE[0]

// ---- herraje guardado en un proyecto o en un archivo: sólo números en rango y textos cortos ----
const numEn = (v: unknown, a: number, b: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d)
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max) : "")
const leerAgujero = (v: unknown): Agujero | undefined => {
  if (!v || typeof v !== "object") return undefined
  const a = v as Record<string, unknown>
  const capa = txt(a.capa, 30).replace(/[^\w\- ]/g, "")
  return { d: numEn(a.d, 1, 40, 8), prof: numEn(a.prof, 0, 60, 12), ...(capa ? { capa } : {}) }
}
/** Un herraje leído de algo guardado (proyecto, archivo), o null si no sirve. */
export function leerHerraje(v: unknown): DefHerraje | null {
  if (!v || typeof v !== "object") return null
  const h = v as Record<string, unknown>
  const id = txt(h.id, 40).replace(/[^\w-]/g, "")
  const nombre = txt(h.nombre, 60)
  if (!id || !nombre || id === "__proto__") return null
  const caraQ = leerAgujero(h.caraQ)
  const ac = h.acompanante && typeof h.acompanante === "object" ? (h.acompanante as Record<string, unknown>) : null
  const largoMinQ = numEn(h.largoMinQ, 0, 2000, 0)
  return {
    id,
    nombre,
    compra: txt(h.compra, 80) || nombre,
    precio: numEn(h.precio, 0, 100000, 0),
    borde: numEn(h.borde, 10, 500, 50),
    separacion: numEn(h.separacion, 32, 2000, 320),
    sistema32: h.sistema32 === true,
    minimo: Math.round(numEn(h.minimo, 1, 10, 1)),
    ...(largoMinQ ? { largoMinQ } : {}),
    ...(leerAgujero(h.caraP) ? { caraP: leerAgujero(h.caraP) } : {}),
    ...(leerAgujero(h.cantoQ) ? { cantoQ: leerAgujero(h.cantoQ) } : {}),
    ...(caraQ ? { caraQ: { ...caraQ, L: numEn((h.caraQ as Record<string, unknown>).L, 0, 200, 34) } } : {}),
    ...(ac
      ? {
          acompanante: {
            C: numEn(ac.C, 0, 500, 32),
            compra: txt(ac.compra, 80) || "Taquete",
            precio: numEn(ac.precio, 0, 100000, 0),
            ...(leerAgujero(ac.caraP) ? { caraP: leerAgujero(ac.caraP) } : {}),
            ...(leerAgujero(ac.cantoQ) ? { cantoQ: leerAgujero(ac.cantoQ) } : {}),
          },
        }
      : {}),
    ...(txt(h.nota, 200) ? { nota: txt(h.nota, 200) } : {}),
  }
}
