// "Desplazar y posicionar" del Diseñar: compensar vectores, copiar en matriz, copiar en malla circular y anidar.
// Sin pantalla, para poder probarlo. Cada función devuelve las formas NUEVAS; quién las llama decide
// si borra las originales y si deja elegidas las nuevas.
import { type Forma, type P, aplanar, cajaDe, centro, copiaForma, desdeTrazos, espejo, girar, mover, nuevoId, offset } from "./geometria"
import { anidar, hojasComoDibujo, separarPiezas } from "@/lib/generador/anidado"

export const MAX_COPIAS = 500

// ---------------------------------------------------------------------------
// Compensar vectores
// ---------------------------------------------------------------------------
export type OpcionesCompensar = {
  lado: "exterior" | "interior" | "ambos"
  /** mm, positivo */
  distancia: number
  /** esquinas en punta (como una fresa en V o un láser) en vez de redondeadas */
  esquinasAgudas: boolean
}

export function compensarVectores(formas: Forma[], o: OpcionesCompensar): Forma[] {
  if (!formas.length || !(o.distancia > 0)) return []
  const esq = o.esquinasAgudas ? "rectas" : "redondas"
  const fuera = o.lado !== "interior" ? offset(formas, o.distancia, esq) : []
  const dentro = o.lado !== "exterior" ? offset(formas, -o.distancia, esq) : []
  return [...fuera, ...dentro]
}

// ---------------------------------------------------------------------------
// Copiar en matriz
// ---------------------------------------------------------------------------
export type OpcionesMatriz = {
  filas: number
  columnas: number
  /** hueco: x,y es el espacio LIBRE entre piezas; desplazamiento: x,y es la distancia de centro a centro */
  modo: "hueco" | "desplazamiento"
  x: number
  y: number
  /** voltear (espejo) una de cada dos columnas / filas, como se hace para ahorrar material o hacer motivos simétricos */
  simetriaX: boolean
  simetriaY: boolean
  /** cada fila se corre `escalonX` y cada columna `escalonY` (tresbolillo) */
  escalonX: number
  escalonY: number
  agrupar: boolean
}

export const matrizPorOmision: OpcionesMatriz = { filas: 1, columnas: 2, modo: "hueco", x: 0, y: 0, simetriaX: false, simetriaY: false, escalonX: 0, escalonY: 0, agrupar: false }

/** Las copias de una matriz de filas × columnas, sin contar la original (que ocupa la primera celda). */
export function copiarMatriz(formas: Forma[], o: OpcionesMatriz): Forma[] {
  const caja = cajaDe(formas)
  if (!caja) return []
  const f = Math.max(1, Math.round(o.filas) || 1)
  const c = Math.max(1, Math.round(o.columnas) || 1)
  if (f * c < 2 || f * c > MAX_COPIAS) return []
  const w = caja.x1 - caja.x0
  const h = caja.y1 - caja.y0
  const px = o.modo === "hueco" ? w + o.x : o.x
  const py = o.modo === "hueco" ? h + o.y : o.y
  const out: Forma[] = []
  for (let j = 0; j < f; j++) {
    for (let i = 0; i < c; i++) {
      if (i === 0 && j === 0) continue
      const dx = i * px + j * o.escalonX
      const dy = j * py + i * o.escalonY
      const g = nuevoId()
      // el centro de esta celda, para voltear la copia sobre sí misma
      const cc: P = [(caja.x0 + caja.x1) / 2 + dx, (caja.y0 + caja.y1) / 2 + dy]
      for (const orig of formas) {
        let n = mover(copiaForma(orig, true), dx, dy)
        if (o.simetriaX && i % 2 === 1) n = espejo(n, "h", cc)
        if (o.simetriaY && j % 2 === 1) n = espejo(n, "v", cc)
        out.push({ ...n, ...(o.agrupar ? { grupo: g } : orig.grupo ? { grupo: `${orig.grupo}-${g}` } : {}) })
      }
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Copiar en malla circular
// ---------------------------------------------------------------------------
export type OpcionesCircular = {
  /** total de piezas contando la original */
  total: number
  centro: P
  /** girar cada copia; si no, la copia conserva su orientación y sólo cambia de lugar */
  rotar: boolean
  /** "total": el ángulo se reparte entre todas las piezas; "paso": el ángulo es el que hay de una a la siguiente */
  modo: "total" | "paso"
  grados: number
  agrupar: boolean
}

export const circularPorOmision: OpcionesCircular = { total: 6, centro: [0, 0], rotar: true, modo: "total", grados: 360, agrupar: false }

export function copiarMallaCircular(formas: Forma[], o: OpcionesCircular): Forma[] {
  const caja = cajaDe(formas)
  if (!caja) return []
  const n = Math.min(MAX_COPIAS, Math.max(2, Math.round(o.total) || 2))
  const completo = o.modo === "total" && Math.abs(Math.abs(o.grados) - 360) < 1e-6
  const pasoGrados = o.modo === "paso" ? o.grados : o.grados / (completo ? n : n - 1)
  const paso = (pasoGrados * Math.PI) / 180
  const cc = centro(caja)
  const out: Forma[] = []
  for (let i = 1; i < n; i++) {
    const a = paso * i
    const g = nuevoId()
    // sin rotar: la pieza viaja sobre el círculo con el mismo "frente" (se mueve su centro, no se gira)
    const co = Math.cos(a), s = Math.sin(a)
    const nuevoCentro: P = [o.centro[0] + (cc[0] - o.centro[0]) * co - (cc[1] - o.centro[1]) * s, o.centro[1] + (cc[0] - o.centro[0]) * s + (cc[1] - o.centro[1]) * co]
    for (const orig of formas) {
      const copia = copiaForma(orig, true)
      const n2 = o.rotar ? girar(copia, a, o.centro) : mover(copia, nuevoCentro[0] - cc[0], nuevoCentro[1] - cc[1])
      out.push({ ...n2, ...(o.agrupar ? { grupo: g } : orig.grupo ? { grupo: `${orig.grupo}-${g}` } : {}) })
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Anidar piezas
// ---------------------------------------------------------------------------
export type OpcionesAnidarPiezas = {
  hoja: { ancho: number; alto: number }
  /** diámetro de la herramienta (mm): las piezas quedan separadas al menos esto */
  diametro: number
  /** holgura extra entre piezas (mm) */
  holgura: number
  /** espacio libre entre las piezas y la orilla de la hoja (mm) */
  margen: number
  /** permitir girar las piezas 90° para que quepan mejor */
  girar: boolean
  capaPorOmision: string
  capasConocidas: string[]
}

export type ResultadoAnidarPiezas = { nuevas: Forma[]; hojas: number; aprovechamiento: number; noCaben: number; piezas: number }

export function anidarPiezas(formas: Forma[], o: OpcionesAnidarPiezas): ResultadoAnidarPiezas {
  const dib = { trazos: formas.map((f) => ({ pts: aplanar(f), cerrado: f.cerrada, capa: f.capa })), avisos: [], unidades: "mm" }
  const piezas = separarPiezas(dib).map((d, i) => ({ id: `p${i}`, nombre: `Pieza ${i + 1}`, dibujo: d, cantidad: 1 }))
  const r = anidar(piezas, { hoja: o.hoja, separacion: Math.max(0, o.diametro) + Math.max(0, o.holgura), margen: Math.max(0, o.margen), girar: o.girar, conservarCapas: true })
  const trazos = hojasComoDibujo(r, o.hoja).trazos.filter((x) => x.capa !== "HOJA")
  return {
    nuevas: desdeTrazos(trazos, o.capaPorOmision, o.capasConocidas),
    hojas: r.hojas.length,
    aprovechamiento: r.aprovechamiento,
    noCaben: r.noCaben.length,
    piezas: piezas.length,
  }
}
