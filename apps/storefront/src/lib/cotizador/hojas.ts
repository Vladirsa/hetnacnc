// Cuántas piezas caben en una hoja y cuántas hojas lleva el pedido
// (estrategia 3.2). Es el mismo cálculo que la app del Cotizador
// (lib/services/aprovechamiento.dart): filas × columnas probando la pieza
// derecha y girada 90°, más una franja con lo que sobra en el otro sentido.
// Las hojas se compran completas.
//
// Acomodo rectangular (por la caja de la pieza): con figuras irregulares un
// taller con nesting real puede acomodar más; nunca menos.

export type ResultadoHojas = {
  porHoja: number
  hojas: number
  piezas: number
  sobranEnUltima: number
  aprovechamientoPct: number
  girada: boolean
  cabe: boolean
  /** Medidas de la hoja usada (mm) */
  hojaL: number
  hojaA: number
}

// Hoja estándar de MDF, triplay, acrílico y lámina en México: 4 × 8 pies
export const HOJA_ESTANDAR = { largo: 2440, ancho: 1220 }

// Separación entre piezas y orilla (mm). Es LA MISMA que usa el precio
// (estimador.ts y, en el backend, estimador-referencia.ts): antes el texto
// "caben X por hoja" usaba 10/15 mm y el precio 6/10 mm, y no cuadraban.
export const SEPARACION_HOJA = { sep: 6, orilla: 10 }
/** Lo que el texto "Caben N por hoja" deja libre, dicho al cliente. */
export const MARGEN_TEXTO = `dejando ${SEPARACION_HOJA.orilla / 10} cm de orilla y ${SEPARACION_HOJA.sep} mm entre piezas para la herramienta`

export const SEPARACION: Record<string, { sep: number; orilla: number }> = {
  laser_co2: SEPARACION_HOJA,
  router: SEPARACION_HOJA,
  plasma: SEPARACION_HOJA,
}

const cuantas = (disponible: number, pieza: number, sep: number) => (pieza <= 0 || disponible < pieza ? 0 : Math.floor((disponible + sep) / (pieza + sep)))

export function calcularHojas(o: { pzL: number; pzA: number; piezas: number; matL?: number; matA?: number; sep?: number; orilla?: number }): ResultadoHojas {
  const matL = o.matL ?? HOJA_ESTANDAR.largo
  const matA = o.matA ?? HOJA_ESTANDAR.ancho
  const sep = o.sep ?? 0
  const orilla = o.orilla ?? 0
  const uL = matL - 2 * orilla
  const uA = matA - 2 * orilla
  const acomodo = (l: number, a: number, girada: boolean) => {
    const cols = cuantas(uL, l, sep)
    const filas = cuantas(uA, a, sep)
    let total = cols * filas
    if (total > 0) {
      const f1 = cuantas(uL - cols * (l + sep), a, sep) * cuantas(uA, l, sep)
      const f2 = cuantas(uL, a, sep) * cuantas(uA - filas * (a + sep), l, sep)
      total += Math.max(f1, f2)
    }
    return { total, girada }
  }
  const a = acomodo(o.pzL, o.pzA, false)
  const b = acomodo(o.pzA, o.pzL, true)
  const mejor = b.total > a.total ? b : a
  const n = Math.max(0, Math.round(o.piezas))
  const hojas = mejor.total > 0 ? Math.ceil(n / mejor.total) : 0
  const area = hojas * matL * matA
  return {
    porHoja: mejor.total,
    hojas,
    piezas: n,
    sobranEnUltima: mejor.total > 0 && hojas > 0 ? hojas * mejor.total - n : 0,
    aprovechamientoPct: area > 0 ? Math.round(((n * o.pzL * o.pzA) / area) * 1000) / 10 : 0,
    girada: mejor.girada,
    cabe: mejor.total > 0,
    hojaL: matL,
    hojaA: matA,
  }
}

const metros = (mm: number) => (mm / 1000).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Texto corto para mostrar al cliente. */
export function textoHojas(r: ResultadoHojas): string {
  const medida = `${metros(Math.min(r.hojaL, r.hojaA))} × ${metros(Math.max(r.hojaL, r.hojaA))} m`
  // Sin "caben 1": la pieza no cabe y se hace en secciones unidas (ronda 3, dic 2026)
  if (!r.cabe) return `La pieza es más grande que la hoja de ${medida}: se hace en secciones unidas o en material de mayor formato`
  const h = r.hojas === 1 ? "1 hoja" : `${r.hojas} hojas`
  // "Caben 9" cuando a ojo caben 12 (ronda 4, Fernando): se explica el margen
  return `Caben ${r.porHoja} por hoja de ${medida} (${MARGEN_TEXTO}) · tu pedido usa ${h} (${r.aprovechamientoPct}% aprovechado${r.sobranEnUltima ? `, ${r.sobranEnUltima === 1 ? "queda 1 lugar libre" : `quedan ${r.sobranEnUltima} lugares libres`} en la última` : ""})`
}

export type RectAcomodo = { x: number; y: number; l: number; a: number }
/**
 * Ronda 9 (Fernando): "Caben 9 por hoja" sin dibujo hacía pensar que cabían 12.
 * Devuelve las posiciones (mm, desde la esquina de la hoja) del mismo acomodo que
 * cuenta calcularHojas, para dibujarlo.
 */
export function posicionesAcomodo(o: { pzL: number; pzA: number; matL?: number; matA?: number; sep?: number; orilla?: number }): RectAcomodo[] {
  const matL = o.matL ?? HOJA_ESTANDAR.largo
  const matA = o.matA ?? HOJA_ESTANDAR.ancho
  const sep = o.sep ?? 0
  const orilla = o.orilla ?? 0
  const uL = matL - 2 * orilla
  const uA = matA - 2 * orilla
  const plan = (l: number, a: number) => {
    const out: RectAcomodo[] = []
    const cols = cuantas(uL, l, sep)
    const filas = cuantas(uA, a, sep)
    if (!cols || !filas) return out
    for (let i = 0; i < cols; i++) for (let j = 0; j < filas; j++) out.push({ x: orilla + i * (l + sep), y: orilla + j * (a + sep), l, a })
    // franja sobrante con la pieza girada (la mejor de las dos, como en calcularHojas)
    const x0 = cols * (l + sep), y0 = filas * (a + sep)
    const c1 = cuantas(uL - x0, a, sep), r1 = cuantas(uA, l, sep)
    const c2 = cuantas(uL, a, sep), r2 = cuantas(uA - y0, l, sep)
    if (c1 * r1 >= c2 * r2) {
      for (let i = 0; i < c1; i++) for (let j = 0; j < r1; j++) out.push({ x: orilla + x0 + i * (a + sep), y: orilla + j * (l + sep), l: a, a: l })
    } else {
      for (let i = 0; i < c2; i++) for (let j = 0; j < r2; j++) out.push({ x: orilla + i * (a + sep), y: orilla + y0 + j * (l + sep), l: a, a: l })
    }
    return out
  }
  const p1 = plan(o.pzL, o.pzA)
  const p2 = plan(o.pzA, o.pzL)
  return p2.length > p1.length ? p2 : p1
}
