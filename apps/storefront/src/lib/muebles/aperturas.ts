// Abrir el mueble en el 3D: cómo se mueve cada puerta y cada cajón para ver el interior sin
// quitar nada. Aquí sólo va la geometría (en mm del mueble: x = ancho, y = fondo hacia atrás,
// z = alto); el 3D la anima. No cambia el diseño ni lo que se corta.

import type { MuebleCompleto } from "@/lib/generador/componentes"

type Pt = [number, number, number]

export const REGLAS_ABRIR = {
  puerta: 100, // grados que abre una puerta de bisagra lateral
  abatible: 90, // grados de una puerta con bisagra arriba
  cajonMin: 0.35, // el cajón de más arriba sale este tanto de su fondo…
  cajonMax: 0.7, // …y el de más abajo, este (escalonados: se ve dentro de todos)
}

/** Cómo se abre una pieza: gira sobre su bisagra o corre hacia el frente. Con t = 1 está abierta del todo. */
export type Apertura = { tipo: "giro"; pivote: Pt; eje: Pt; angulo: number } | { tipo: "corre"; mover: Pt }
export type Aperturas = { piezas: (Apertura | null)[]; accesorios: (Apertura | null)[] }

const rad = (g: number) => (g * Math.PI) / 180

/** Dónde queda un punto del mueble con la pieza abierta un tanto `t` (0 a 1). */
export function puntoAbierto(a: Apertura, t: number, p: Pt): Pt {
  if (a.tipo === "corre") return [p[0] + a.mover[0] * t, p[1] + a.mover[1] * t, p[2] + a.mover[2] * t]
  const [x, y, z] = [p[0] - a.pivote[0], p[1] - a.pivote[1], p[2] - a.pivote[2]]
  const c = Math.cos(a.angulo * t), s = Math.sin(a.angulo * t)
  // giro sobre z (bisagra lateral) o sobre x (bisagra arriba)
  const g: Pt = a.eje[2] ? [x * c - y * s, x * s + y * c, z] : [x, y * c - z * s, y * s + z * c]
  return [g[0] + a.pivote[0], g[1] + a.pivote[1], g[2] + a.pivote[2]]
}

/** Lo que se necesita de una pieza para saber cómo abre (las del mueble ya lo traen). */
export type PiezaQueAbre = { nombre: string; plano: string; desfase: number; contorno: [number, number][]; rol?: string; barrenos?: { u: number; v: number; d: number }[] }
type AccesorioQueAbre = { tipo: string; a?: Pt; b?: Pt }
type Lado = "izq" | "der" | "arriba"

/** De qué lado va la bisagra, leído de la propia puerta: donde están sus cazoletas (barrenos de 26 mm o más). */
export function ladoDeBisagra(p: PiezaQueAbre): Lado {
  const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
  const u0 = Math.min(...us), u1 = Math.max(...us), v1 = Math.max(...vs)
  const caz = (p.barrenos || []).filter((b) => b.d >= 26)
  if (!caz.length) return "izq"
  const u = caz.reduce((t, b) => t + b.u, 0) / caz.length, v = caz.reduce((t, b) => t + b.v, 0) / caz.length
  const aIzq = u - u0, aDer = u1 - u, aArriba = v1 - v
  // en fila a lo ancho y pegadas a la orilla de arriba: puerta abatible
  const enFila = caz.length > 1 && Math.max(...caz.map((b) => b.v)) - Math.min(...caz.map((b) => b.v)) < 1
  if (enFila && aArriba < Math.min(aIzq, aDer)) return "arriba"
  return aIzq <= aDer ? "izq" : "der"
}

/** Las aperturas de un mueble: una por pieza (null = no se mueve) y una por accesorio (las jaladeras siguen a su frente). */
export function aperturasDeMueble(m: MuebleCompleto): Aperturas {
  const bisagra = new Map(m.tablerosFinales.filter((t) => t.rol === "puerta").map((t) => [t.nombre, (t.bisagra || "izq") as Lado]))
  return aperturasDePiezas(m.piezas, m.accesorios, (p) => bisagra.get(p.nombre))
}

/**
 * Lo mismo a partir de las puras piezas (un cuarto completo, donde no se tiene el mueble armado a la mano):
 * el lado de la bisagra se lee de las cazoletas de cada puerta, salvo que `bisagraDe` lo diga.
 */
export function aperturasDePiezas(todas: PiezaQueAbre[], accs: AccesorioQueAbre[] = [], bisagraDe?: (p: PiezaQueAbre) => Lado | undefined): Aperturas {
  const m = { piezas: todas, accesorios: accs }
  const piezas: (Apertura | null)[] = m.piezas.map(() => null)
  const caja = (i: number) => {
    const us = m.piezas[i].contorno.map((q) => q[0]), vs = m.piezas[i].contorno.map((q) => q[1])
    return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) }
  }
  // puertas: giran sobre la orilla de su bisagra, hacia el frente
  m.piezas.forEach((p, i) => {
    if (p.rol !== "puerta" || p.plano !== "frontal") return
    const c = caja(i), lado = bisagraDe?.(p) || ladoDeBisagra(p)
    if (lado === "arriba") piezas[i] = { tipo: "giro", pivote: [c.u0, p.desfase, c.v1], eje: [1, 0, 0], angulo: -rad(REGLAS_ABRIR.abatible) }
    else piezas[i] = { tipo: "giro", pivote: [lado === "izq" ? c.u0 : c.u1, p.desfase, c.v0], eje: [0, 0, 1], angulo: (lado === "izq" ? -1 : 1) * rad(REGLAS_ABRIR.puerta) }
  })
  // cajones: todas sus piezas corren juntas; el nombre del cajón es lo que va antes de «: »
  const cajones = new Map<string, number[]>()
  m.piezas.forEach((p, i) => {
    if (p.rol !== "frente" && p.rol !== "cajon") return
    const corte = p.nombre.lastIndexOf(": ")
    if (corte < 0) return
    const k = p.nombre.slice(0, corte)
    cajones.set(k, [...(cajones.get(k) || []), i])
  })
  const lista = [...cajones.values()]
    .filter((idx) => idx.some((i) => m.piezas[i].rol === "frente"))
    .map((idx) => {
      const frente = idx.find((i) => m.piezas[i].rol === "frente")!
      // fondo del cajón: lo que miden sus costados (piezas laterales: u = fondo)
      const lados = idx.filter((i) => m.piezas[i].plano === "lateral").map(caja)
      return { idx, alto: caja(frente).v0, columna: Math.round(caja(frente).u0), fondo: lados.length ? Math.max(...lados.map((c) => c.u1 - c.u0)) : 0 }
    })
    .filter((c) => c.fondo > 0)
  // escalonados por columna: el de arriba sale menos, el de abajo más
  for (const col of new Set(lista.map((c) => c.columna))) {
    const suyos = lista.filter((c) => c.columna === col).sort((a, b) => b.alto - a.alto)
    suyos.forEach((c, k) => {
      const tanto = suyos.length === 1 ? REGLAS_ABRIR.cajonMax : REGLAS_ABRIR.cajonMin + ((REGLAS_ABRIR.cajonMax - REGLAS_ABRIR.cajonMin) * k) / (suyos.length - 1)
      for (const i of c.idx) piezas[i] = { tipo: "corre", mover: [0, -c.fondo * tanto, 0] }
    })
  }
  // jaladeras: la del frente que tienen detrás
  const accesorios = m.accesorios.map((ac) => {
    if (ac.tipo !== "jaladera" || !ac.a || !ac.b) return null
    const x = (ac.a[0] + ac.b[0]) / 2, z = (ac.a[2] + ac.b[2]) / 2, ya = ac.a[1]
    const i = m.piezas.findIndex((p, k) => {
      if (!piezas[k] || p.plano !== "frontal" || (p.rol !== "puerta" && p.rol !== "frente")) return false
      const c = caja(k)
      return x >= c.u0 && x <= c.u1 && z >= c.v0 && z <= c.v1 && Math.abs(ya - p.desfase) < 60
    })
    return i < 0 ? null : piezas[i]
  })
  return { piezas, accesorios }
}
