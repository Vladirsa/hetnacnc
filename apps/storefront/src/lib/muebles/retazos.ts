// Retazos: lo que sobra de cada hoja después de acomodar las piezas, y el inventario
// «Mis retazos» del taller. Un retazo es un rectángulo que sale con cortes rectos de
// lado a lado (se puede sacar con sierra), no los huecos sueltos entre piezas.
//
//   ┌──────────────────────────┬───────────┐
//   │  B: franja de arriba     │           │
//   ├──────────────────────────┤  A: tira  │
//   │  piezas acomodadas       │  del final│
//   └──────────────────────────┴───────────┘
import type { HojaAcomodada } from "@/lib/generador/acomodoHojas"

/** Reglas del taller para decidir qué sobrante vale la pena guardar. */
export const REGLAS_RETAZO = {
  /** lado más corto mínimo (mm): menos que esto ya no sirve ni para un zoclo */
  ladoMin: 300,
  /** área mínima (m²) */
  areaMinM2: 0.15,
  /** cuántos retazos guarda el inventario como máximo */
  maximo: 200,
}

export type Retazo = {
  /** material y grosor, como se llama el grupo de hojas («Melamina blanca 18 mm») */
  material: string
  /** lado largo y lado corto, en mm enteros (hacia abajo: nunca promete más de lo que hay) */
  largo: number
  ancho: number
  /** ¿la veta de la hoja corre por el lado largo del retazo? (la tira del final suele quedar atravesada) */
  vetaLargo: boolean
  /** de qué hoja del grupo salió (1, 2, 3…) */
  hoja: number
  /** dónde queda en la hoja (para dibujarlo): esquina y tamaño en mm de la hoja */
  x: number
  y: number
  w: number
  h: number
}

export type MedidasHoja = { largo: number; ancho: number; separacion: number }

const sirve = (w: number, h: number) => Math.min(w, h) >= REGLAS_RETAZO.ladoMin && (w * h) / 1e6 >= REGLAS_RETAZO.areaMinM2

/** Los retazos rectos de una hoja: la tira del final y la franja sobre las piezas. */
export function retazosDeHoja(h: HojaAcomodada, m: MedidasHoja): Omit<Retazo, "material" | "hoja">[] {
  if (!h.colocadas.length) return []
  const xMax = Math.max(...h.colocadas.map((c) => c.x + c.w))
  const yMax = Math.max(...h.colocadas.map((c) => c.y + c.h))
  const salida: Omit<Retazo, "material" | "hoja">[] = []
  const agrega = (x: number, y: number, w: number, alto: number) => {
    const fw = Math.floor(w), fh = Math.floor(alto)
    if (fw > 0 && fh > 0 && sirve(fw, fh)) salida.push({ largo: Math.max(fw, fh), ancho: Math.min(fw, fh), vetaLargo: fw >= fh, x, y, w: fw, h: fh })
  }
  // A: del final de las piezas (más el paso de la fresa) al final de la hoja, a todo lo ancho
  const xa = xMax + m.separacion
  agrega(xa, 0, m.largo - xa, m.ancho)
  // B: sobre las piezas, sólo hasta donde empieza A (no se enciman)
  const yb = yMax + m.separacion
  agrega(0, yb, Math.min(xa, m.largo), m.ancho - yb)
  return salida
}

/** Todos los retazos de un acomodo, por grupo de material. Cada grupo se mide con su hoja (la de `m` si el grupo no la trae). */
export function retazosDeAcomodo(grupos: { nombre: string; hojas: HojaAcomodada[]; largo?: number; ancho?: number }[], m: MedidasHoja): Retazo[] {
  return grupos.flatMap((g) => {
    const suya = { ...m, largo: g.largo || m.largo, ancho: g.ancho || m.ancho }
    return g.hojas.flatMap((h, i) => retazosDeHoja(h, suya).map((r) => ({ ...r, material: g.nombre, hoja: i + 1 })))
  })
}

export const areaRetazosM2 = (rs: { largo: number; ancho: number }[]) => rs.reduce((t, r) => t + (r.largo * r.ancho) / 1e6, 0)

// ---------------------------------------------------------------------
// Inventario «Mis retazos» (en el navegador del taller y, con sesión, en su cuenta)
// ---------------------------------------------------------------------

export const LLAVE_RETAZOS = "hetna_retazos_v1"
export type RetazoGuardado = { id: string; material: string; largo: number; ancho: number; origen: string; fecha: string; /** ¿la veta corre por su lado largo? Los guardados antes de tener el dato no lo traen. */ vetaLargo?: boolean }

/** Lo guardado, ya revisado: descarta lo que no tenga forma de retazo. */
export function retazosValidos(x: unknown): RetazoGuardado[] {
  if (!Array.isArray(x)) return []
  const ok: RetazoGuardado[] = []
  for (const r of x as Partial<RetazoGuardado>[]) {
    if (!r || typeof r.id !== "string" || typeof r.material !== "string" || !r.material.trim()) continue
    const largo = Number(r.largo), ancho = Number(r.ancho)
    if (!Number.isFinite(largo) || !Number.isFinite(ancho) || largo <= 0 || ancho <= 0 || largo > 6000 || ancho > 6000) continue
    ok.push({ id: r.id, material: r.material.slice(0, 80), largo: Math.max(largo, ancho), ancho: Math.min(largo, ancho), origen: typeof r.origen === "string" ? r.origen.slice(0, 60) : "", fecha: typeof r.fecha === "string" ? r.fecha.slice(0, 10) : "", ...(typeof r.vetaLargo === "boolean" ? { vetaLargo: largo >= ancho ? r.vetaLargo : !r.vetaLargo } : {}) })
  }
  return ok.slice(0, REGLAS_RETAZO.maximo)
}

/** Agrega los retazos de un trabajo al inventario (los nuevos primero). `ahora` e `idBase` se pasan para que sea predecible. */
export function agregarRetazos(inventario: RetazoGuardado[], nuevos: (Pick<Retazo, "material" | "largo" | "ancho"> & { vetaLargo?: boolean })[], origen: string, ahora: Date, idBase = `${ahora.getTime().toString(36)}`): RetazoGuardado[] {
  const fecha = ahora.toISOString().slice(0, 10)
  const entran = nuevos.map((r, i) => ({ id: `${idBase}-${i}`, material: r.material, largo: r.largo, ancho: r.ancho, origen: origen.slice(0, 60), fecha, ...(typeof r.vetaLargo === "boolean" ? { vetaLargo: r.vetaLargo } : {}) }))
  return [...entran, ...inventario].slice(0, REGLAS_RETAZO.maximo)
}

export const quitarRetazo = (inventario: RetazoGuardado[], id: string) => inventario.filter((r) => r.id !== id)

/** Retazos guardados del mismo material donde cabe una pieza de esas medidas (en cualquier sentido). */
export function retazosDondeCabe(inventario: RetazoGuardado[], material: string, largo: number, ancho: number): RetazoGuardado[] {
  const L = Math.max(largo, ancho), A = Math.min(largo, ancho)
  return inventario.filter((r) => r.material === material && r.largo >= L && r.ancho >= A)
}
