// Fundas de celular a la medida (25 dic 2026): el contorno sale del celular
// elegido (celulares.ts) y se arma en el navegador con manifold-3d, igual que
// los Modelos 3D. Se imprime acostada, con la espalda en la cama y sin soportes:
//  · la ceja que detiene la pantalla sube a 45°;
//  · las ventanas cortas (botones, cargador) llevan el techo a 45° y las largas
//    van abiertas hacia arriba, para no imprimir puentes largos en TPU;
//  · el diseño de la espalda va hundido, calado o al ras en otro color: en
//    relieve quedaría en la primera capa y pediría soportes.
//
// Ejes: viendo la pantalla, x a la derecha, y hacia arriba, z = 0 en la cama.
import { contornoCelular, type Celular, type RectAtras } from "./celulares"
import { cargarManifold } from "./partir3d"
import { type Malla, type P, conPartes } from "./vectores"

export type ModoDiseno = "grabado" | "color" | "calado"
export type Patron = "liso" | "panal" | "puntos" | "rombos" | "rayas"

export const PATRONES: { id: Patron; nombre: string }[] = [
  { id: "liso", nombre: "Lisa" },
  { id: "panal", nombre: "Panal" },
  { id: "puntos", nombre: "Puntos" },
  { id: "rombos", nombre: "Rombos" },
  { id: "rayas", nombre: "Rayas" },
]
export const MODOS_DISENO: { id: ModoDiseno; nombre: string; nota: string }[] = [
  { id: "grabado", nombre: "Hundido", nota: "Se marca 0.6 mm hacia adentro. Sirve en cualquier impresora." },
  { id: "color", nombre: "Dos colores", nota: "Queda al ras, en otro color. Para impresoras de varios colores." },
  { id: "calado", nombre: "Calado", nota: "Atraviesa la espalda y se ve el celular." },
]

export type OpcionesFunda = {
  /** Grosor de la espalda */
  espalda: number
  /** Grosor de la orilla */
  pared: number
  /** Holgura por lado */
  holgura: number
  /** Cuánto sube la ceja sobre la pantalla */
  ceja: number
  patron: Patron
  modoPatron: ModoDiseno
  /** Tamaño de cada figura del patrón */
  tamano: number
  /** Contornos del dibujo (texto, ícono, imagen) en mm, VIENDO LA ESPALDA: x desde la izquierda, y hacia arriba desde abajo */
  diseno: P[][][]
  modoDiseno: ModoDiseno
  /** Sólo un aro bajo para comprobar contorno, cámara y botones antes de imprimir la funda */
  prueba: boolean
}

export const FUNDA_FABRICA: OpcionesFunda = {
  espalda: 1.6, pared: 1.6, holgura: 0.2, ceja: 1.2,
  patron: "liso", modoPatron: "calado", tamano: 9,
  diseno: [], modoDiseno: "grabado", prueba: false,
}
/** Topes de cada medida: los mismos en los deslizadores y al armar. */
export const TOPES_FUNDA = {
  espalda: [1.2, 2.4], pared: [1.2, 3], holgura: [0, 0.6], ceja: [0.8, 2], tamano: [5, 16],
} as const

export type ResultadoFunda = {
  malla: Malla
  /** Medidas de afuera */
  medidas: [number, number, number]
  /** Un solo cuerpo cerrado (más lo de otro color) */
  cerrado: boolean
  avisos: string[]
}

const HUNDIDO = 0.6 // mm que entra el diseño: 3 capas de 0.2
const lim = (v: number, [a, z]: readonly [number, number]) => Math.min(z, Math.max(a, Number.isFinite(v) ? v : a))

/** El rectángulo de la cámara, visto desde la pantalla, con `d` de más por lado. */
function rectFrente(r: RectAtras, c: Celular, d: number): P[] {
  const x0 = c.ancho - r.x1 - d, x1 = c.ancho - r.x0 + d
  const y0 = c.largo - r.y1 - d, y1 = c.largo - r.y0 + d
  const R = Math.max(0.3, Math.min(r.r + d, (x1 - x0) / 2, (y1 - y0) / 2))
  const pts: P[] = []
  for (const [cx, cy, a0] of [[x1 - R, y0 + R, -90], [x1 - R, y1 - R, 0], [x0 + R, y1 - R, 90], [x0 + R, y0 + R, 180]])
    for (let i = 0; i <= 12; i++) {
      const a = ((a0 + (90 * i) / 12) * Math.PI) / 180
      pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)])
    }
  return pts
}

type Ventana = { a: number; z: number; alto: number; abierta: boolean }

/** Junta las ventanas que dejarían un poste muy delgado y abre hacia arriba las largas. */
export function ventanas(huecos: { a: number; z: number; alto: number; abierta?: boolean }[]): Ventana[] {
  const v = huecos.map((h) => ({ ...h, abierta: !!h.abierta })).sort((p, q) => p.a - q.a)
  const r: Ventana[] = []
  for (const h of v) {
    const u = r[r.length - 1]
    if (u && h.a - u.z < 2.2) {
      u.z = Math.max(u.z, h.z)
      u.alto = Math.max(u.alto, h.alto)
      u.abierta ||= h.abierta
    } else r.push(h)
  }
  return r.map((h) => ({ ...h, abierta: h.abierta || h.z - h.a > 20 }))
}

export async function hacerFunda(c: Celular, entrada: OpcionesFunda, wasm?: unknown): Promise<ResultadoFunda> {
  const w = await cargarManifold(wasm as never)
  const { Manifold: M, CrossSection: C } = w
  const vivos: { delete(): void }[] = []
  const v = <T,>(s: T): T => { vivos.push(s as never); return s }
  const o = {
    ...entrada,
    espalda: lim(entrada.espalda, TOPES_FUNDA.espalda),
    pared: lim(entrada.pared, TOPES_FUNDA.pared),
    holgura: lim(entrada.holgura, TOPES_FUNDA.holgura),
    ceja: lim(entrada.ceja, TOPES_FUNDA.ceja),
    tamano: lim(entrada.tamano, TOPES_FUNDA.tamano),
  }
  const avisos: string[] = []
  try {
    const e = o.espalda, G = c.grueso, g = o.holgura
    const H = e + G + o.ceja
    const cs = (p: P[][]) => v(new C(p, "EvenOdd"))
    const base = v(cs([contornoCelular(c)]).hull())
    const off = (d: number) => (d === 0 ? base : v(base.offset(d, "Round", 2, 128)))
    const ext = (s: any, z0: number, z1: number) => v(v(s.extrude(z1 - z0)).translate([0, 0, z0]))
    const eps = 0.01
    // cuerpo entre dos contornos convexos a distinta altura
    const tramo = (d0: number, z0: number, d1: number, z1: number) => v(M.hull([ext(off(d0), z0, z0 + eps), ext(off(d1), z1 - eps, z1)]))
    const suma = (s: any[]) => (s.length === 1 ? s[0] : v(M.union(s)))

    // ── cuerpo: chaflán abajo (sin «pata de elefante» en la mano) y arriba
    const D = g + o.pared
    const ch = Math.min(1, o.pared * 0.6)
    let cuerpo = suma([tramo(D - ch, 0, D, ch), ext(off(D), ch - eps, H - 0.4), tramo(D, H - 0.4 - eps, D - 0.4, H)])
    // ── hueco del celular con la ceja a 45°: arranca al ras de la pantalla
    const zc = e + G - 0.2
    const DENTRO = 0.7 // cuánto tapa la ceja de la orilla del celular
    const sube = g + DENTRO
    const zf = Math.min(zc + sube, H - 0.2)
    cuerpo = v(cuerpo.subtract(suma([ext(off(g), e, zc + eps), tramo(g, zc, g - (zf - zc), zf + eps), ext(off(g - (zf - zc)), zf, H + 1)])))

    // ── cámara: nunca rompe la orilla; abocinada 45° por fuera
    const adentro = off(-0.4)
    const camaras = c.camara.map((r) => ({ justo: v(cs([rectFrente(r, c, 0.6)]).intersect(adentro)), ancho: v(cs([rectFrente(r, c, 1.2)]).intersect(off(0.2))) })).filter((x) => !x.justo.isEmpty())
    if (camaras.length)
      cuerpo = v(cuerpo.subtract(suma(camaras.flatMap((k) => [ext(k.justo, -1, e + 0.1), v(M.hull([ext(k.ancho, -0.1, 0), ext(k.justo, 0.6, 0.6 + eps)]))]))))

    // ── ventanas de los lados. En (a, z), con el techo a 45°; `poner` las lleva a su orilla
    const zm = e + G / 2
    const prisma = (h: Ventana, desde: number, hasta: number, poner: (a: number, n: number, z: number) => [number, number, number]) => {
      const alto = Math.min(h.alto, G - 0.8)
      const z0 = zm - alto / 2, z1 = h.abierta ? H + 1 : zm + alto / 2
      const k = Math.min(alto * 0.45, (h.z - h.a) * 0.3)
      const perfil: [number, number][] = h.abierta
        ? [[h.a + 1, z0], [h.z - 1, z0], [h.z, z0 + 1], [h.z, e + G - 0.5], [h.z + 2, z1], [h.a - 2, z1], [h.a, e + G - 0.5], [h.a, z0 + 1]]
        : [[h.a, z0], [h.z, z0], [h.z, z1 - k], [h.z - k, z1], [h.a + k, z1], [h.a, z1 - k]]
      if (h.abierta) {
        // el perfil abierto no es convexo (se abre arriba): dos convexos
        const abajo = perfil.filter((_, i) => ![4, 5].includes(i)), arriba = [perfil[6], perfil[3], perfil[4], perfil[5]]
        return suma([abajo, arriba].map((q) => v(M.hull(q.flatMap(([a, z]) => [poner(a, desde, z), poner(a, hasta, z)])))))
      }
      return v(M.hull(perfil.flatMap(([a, z]) => [poner(a, desde, z), poner(a, hasta, z)])))
    }
    const F = D + 2 // hasta afuera de la pared
    const T = 1.6 // hacia adentro: se lleva también la ceja
    const L = c.largo, W = c.ancho
    const boton = (x: { c: number; m: number }) => ({ a: L - x.c - x.m - 0.6, z: L - x.c + x.m + 0.6, alto: 5.2 })
    const cortes: any[] = []
    for (const h of ventanas(c.izquierda.map(boton))) cortes.push(prisma(h, -F, T, (a, n, z) => [n, a, z]))
    for (const h of ventanas(c.derecha.map(boton))) cortes.push(prisma(h, W - T, W + F, (a, n, z) => [n, a, z]))
    const abajo = c.abajoAbierto
      ? [{ a: W / 2 - 25, z: W / 2 + 25, alto: 6, abierta: true }]
      : c.puertos.map((p) => ({ a: p.x0 - 0.4, z: p.x1 + 0.4, alto: p.h + 0.3 }))
    for (const h of ventanas(abajo)) cortes.push(prisma(h, -F, T, (a, n, z) => [a, n, z]))
    if (c.rejillaArriba) {
      const n = Math.floor((W * 0.6 + 2.5) / 7)
      const x0 = W / 2 - (n * 7 - 2.5) / 2
      for (let i = 0; i < n; i++) cortes.push(prisma({ a: x0 + i * 7, z: x0 + i * 7 + 4.5, alto: 2.8, abierta: false }, L - T, L + F, (a, m, z) => [a, m, z]))
    }
    if (cortes.length) cuerpo = v(cuerpo.subtract(suma(cortes)))

    // ── espalda: diseño y patrón
    const partes: [string, any][] = []
    if (o.prueba) {
      // Aro de 5 mm de alto con un marco de 6 mm: gasta poco y dice si entra
      const alrededor = camaras.length ? v(C.union(camaras.map((k) => v(k.justo.offset(5, "Round", 2, 64))))) : null
      const vacio = alrededor ? v(off(-6).subtract(alrededor)) : off(-6)
      const zt = Math.min(H, zm)
      cuerpo = v(cuerpo.intersect(v(v(M.cube([W * 3, L * 3, zt])).translate([-W, -L, 0]))))
      if (!vacio.isEmpty()) cuerpo = v(cuerpo.subtract(ext(vacio, -1, e + 1)))
    } else {
      const libre = (orilla: number, cam: number) => {
        const z = off(-orilla)
        return camaras.length ? v(z.subtract(v(C.union(camaras.map((k) => v(k.justo.offset(cam, "Round", 2, 64))))))) : z
      }
      const espejo = (p: P[]): P[] => p.map(([x, y]) => [W - x, y])
      const aplicar = (s: any, modo: ModoDiseno, nombre: string) => {
        if (s.isEmpty()) return
        const h = Math.min(HUNDIDO, e - 0.6)
        cuerpo = v(cuerpo.subtract(ext(s, -1, modo === "calado" ? e + 0.1 : h)))
        if (modo === "color") partes.push([nombre, ext(s, 0, h)])
      }
      const figuras = o.diseno.filter((f) => f.length).map((f) => cs(f.map(espejo)))
      let dibujo = figuras.length ? (figuras.length === 1 ? figuras[0] : v(C.union(figuras))) : null
      if (dibujo) {
        const antes = dibujo.area()
        const area = libre(2.5, 2)
        // El patrón le deja lugar al dibujo completo
        dibujo = v(dibujo.intersect(area))
        if (antes > 0 && dibujo.area() < antes * 0.985) avisos.push("Una parte del diseño queda fuera de la espalda o encima de la cámara y no sale. Muévelo o hazlo más chico.")
      }
      if (o.patron !== "liso") {
        let zona = libre(5, 3.5)
        if (dibujo && !dibujo.isEmpty()) zona = v(zona.subtract(v(v(dibujo.offset(2.2, "Round", 2, 32)).hull())))
        const celdas = v(cs(celdasPatron(o.patron, o.tamano, W, L)).intersect(zona))
        // las orillas dejan pedacitos que la impresora no alcanza a dibujar
        const grandes = celdas.isEmpty() ? [] : celdas.decompose().map((x: any) => v(x)).filter((x: any) => x.area() > 4 && !v(x.offset(-0.6, "Round", 2, 16)).isEmpty())
        if (grandes.length) aplicar(v(C.union(grandes)), o.modoPatron, "Patrón")
      }
      if (dibujo && !dibujo.isEmpty()) {
        const delgado = v(v(dibujo.offset(-0.35, "Round", 2, 16)).offset(0.35, "Round", 2, 16))
        if (delgado.area() < dibujo.area() * 0.6) avisos.push("El diseño tiene líneas de menos de 0.7 mm: hazlo más grande o usa una letra más gruesa para que se alcance a imprimir.")
        aplicar(dibujo, o.modoDiseno, "Diseño")
      }
      // calado: los centros de la O, la A… quedan en el aire
      const cuerpos = cuerpo.decompose().map((x: any) => v(x)).sort((p: any, q: any) => q.volume() - p.volume())
      if (cuerpos.length > 1) {
        cuerpo = cuerpos[0]
        avisos.push("Con el diseño calado, los centros sueltos (como el de la O o la A) se caen. Usa una letra de tipo Esténcil o el modo Hundido.")
      }
    }

    // ── a triángulos, centrada
    const tris = (s: any) => {
      const m = s.getMesh()
      const t: number[] = new Array(m.triVerts.length * 3)
      for (let i = 0; i < m.triVerts.length; i++) {
        const k = m.triVerts[i] * m.numProp
        t[i * 3] = m.vertProperties[k] - W / 2
        t[i * 3 + 1] = m.vertProperties[k + 1] - L / 2
        t[i * 3 + 2] = m.vertProperties[k + 2]
      }
      return t
    }
    const caja = cuerpo.boundingBox()
    const malla = conPartes([o.prueba ? "Prueba" : "Funda", tris(cuerpo)], ...partes.map(([n, s]) => [n, tris(s)] as [string, number[]]))
    return {
      malla,
      medidas: [caja.max[0] - caja.min[0], caja.max[1] - caja.min[1], caja.max[2] - caja.min[2]],
      cerrado: !cuerpo.isEmpty() && cuerpo.decompose().map((x: any) => v(x)).length === 1,
      avisos,
    }
  } finally {
    // manifold vive en memoria de WASM: hay que soltar cada sólido
    for (const s of vivos) {
      try { s.delete() } catch { /* ya liberado */ }
    }
  }
}

/** Figuras del patrón en todo el rectángulo (después se recortan a la espalda). */
export function celdasPatron(patron: Patron, t: number, W: number, L: number): P[][] {
  const r: P[][] = []
  const pared = Math.max(1.6, t * 0.22) // lo que queda entre figuras
  if (patron === "rayas") {
    // ranuras inclinadas a 45°, cortadas en tramos para que la espalda no se abra
    const an = t * 0.45, paso = an + pared, tramo = 24, hueco = 5
    const d = Math.SQRT1_2
    for (let u = -(W + L); u < W + L; u += paso)
      for (let q = -(W + L), i = 0; q < W + L; q += tramo + hueco, i++) {
        const q0 = q + (Math.round(u / paso) % 2 ? (tramo + hueco) / 2 : 0)
        const p = ([[u, q0], [u + an, q0], [u + an, q0 + tramo], [u, q0 + tramo]] as P[]).map(([x, y]) => [W / 2 + (x + y) * d, L / 2 + (y - x) * d] as P)
        if (p.some(([x, y]) => x > 0 && x < W && y > 0 && y < L)) r.push(p.reverse())
      }
    return r
  }
  const lados = patron === "panal" ? 6 : patron === "rombos" ? 4 : 24
  const R = patron === "panal" ? t / Math.sqrt(3) : t / 2
  const dx = patron === "rombos" ? t + pared * 1.5 : t + pared
  const dy = patron === "panal" ? (dx * Math.sqrt(3)) / 2 : patron === "rombos" ? (t * 1.4 + pared * 2) / 2 : (dx * Math.sqrt(3)) / 2
  const ry = patron === "rombos" ? 1.4 : 1
  const cols = Math.ceil(W / dx) + 2, filas = Math.ceil(L / dy) + 2
  for (let j = -filas; j <= filas; j++)
    for (let i = -cols; i <= cols; i++) {
      const cx = W / 2 + i * dx + (Math.abs(j) % 2 ? dx / 2 : 0), cy = L / 2 + j * dy
      if (cx < -t || cx > W + t || cy < -t || cy > L + t) continue
      r.push(Array.from({ length: lados }, (_, k) => {
        const a = (2 * Math.PI * k) / lados + (patron === "panal" ? Math.PI / 6 : 0)
        return [cx + R * Math.cos(a), cy + R * ry * Math.sin(a)] as P
      }))
    }
  return r
}

/** La funda vista por atrás (como la ve el cliente): la misma pieza volteada. */
export function verEspalda(tris: number[]): number[] {
  let alto = 0
  for (let i = 2; i < tris.length; i += 3) alto = Math.max(alto, tris[i])
  const r = tris.slice()
  for (let i = 0; i < r.length; i += 3) {
    r[i] = -r[i]
    r[i + 2] = alto - r[i + 2]
  }
  return r
}

/** Para la vista: pone al final los triángulos del fondo de lo hundido, para pintarlos de otro tono
 *  (0.6 mm casi no se notan en pantalla). Regresa cuántos son. */
export function fondoAlFinal(tris: number[]): { tris: number[]; fondo: number } {
  const a: number[] = [], b: number[] = []
  for (let i = 0; i < tris.length; i += 9) {
    const plano = [2, 5, 8].every((k) => Math.abs(tris[i + k] - HUNDIDO) < 1e-3)
    const t = plano ? b : a
    for (let k = 0; k < 9; k++) t.push(tris[i + k])
  }
  const fondo = b.length / 9
  for (const n of b) a.push(n)
  return { tris: a, fondo }
}

/** Revisa las medidas escritas a mano. Regresa el primer problema, en palabras. */
export function revisarCelular(c: Celular): string {
  const entre = (n: number, a: number, z: number) => Number.isFinite(n) && n >= a && n <= z
  if (!entre(c.largo, 80, 260)) return "El largo del celular debe estar entre 80 y 260 mm."
  if (!entre(c.ancho, 45, 200)) return "El ancho del celular debe estar entre 45 y 200 mm."
  if (!entre(c.grueso, 4.5, 20)) return "El grueso del celular debe estar entre 4.5 y 20 mm."
  if (typeof c.esquina === "number" && !entre(c.esquina, 0, 30)) return "El radio de las esquinas debe estar entre 0 y 30 mm."
  for (const k of c.camara) {
    if (![k.x0, k.x1, k.y0, k.y1].every(Number.isFinite) || k.x1 - k.x0 < 3 || k.y1 - k.y0 < 3) return "Revisa las medidas de la cámara: el ancho y el alto deben ser de 3 mm o más."
    if (k.x1 > c.ancho + 1 || k.y1 > c.largo * 0.7) return "La cámara no cabe en el celular con esas medidas."
  }
  for (const x of [...c.izquierda, ...c.derecha]) if (!Number.isFinite(x.c) || !(x.m > 0)) return "Revisa los botones: «desde» y «hasta» van en milímetros, y «hasta» debe ser el mayor."
  for (const x of [...c.izquierda, ...c.derecha]) if (x.c - x.m < 12 || x.c + x.m > c.largo - 12) return "Los botones quedan muy cerca de una esquina: revisa desde dónde hasta dónde van."
  return ""
}

/** Plantilla 1:1 para papel: se recorta, se pone sobre el celular y se ve si coincide. Viendo la espalda. */
export function plantillaSVG(c: Celular): string {
  const m = 8, W = c.ancho + 2 * m, H = c.largo + 2 * m + 16
  const ruta = (p: [number, number][]) => p.map(([x, y], i) => `${i ? "L" : "M"}${(m + c.ancho - x).toFixed(2)} ${(m + c.largo - y).toFixed(2)}`).join(" ") + " Z"
  const raya = `fill="none" stroke="#000" stroke-width="0.2"`
  const lado = (x: number, b: { c: number; m: number }) => `<path d="M${x} ${(m + b.c - b.m).toFixed(2)} V${(m + b.c + b.m).toFixed(2)}" stroke="#000" stroke-width="1"/>`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(2)}mm" height="${H.toFixed(2)}mm" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}">` +
    `<path d="${ruta(contornoCelular(c))}" ${raya}/>` +
    c.camara.map((r) => `<path d="${ruta(rectFrente(r, c, 0))}" ${raya}/>`).join("") +
    c.izquierda.map((b) => lado(m + c.ancho + 1.5, b)).join("") +
    c.derecha.map((b) => lado(m - 1.5, b)).join("") +
    `<path d="M${m} ${(H - 9).toFixed(2)} h50 M${m} ${(H - 10.5).toFixed(2)} v3 M${m + 50} ${(H - 10.5).toFixed(2)} v3" stroke="#000" stroke-width="0.2" fill="none"/>` +
    `<text x="${m}" y="${(H - 3.5).toFixed(2)}" font-family="sans-serif" font-size="2.8">Esta raya debe medir 50 mm. Imprime al 100 %.</text>` +
    `</svg>`
  )
}
